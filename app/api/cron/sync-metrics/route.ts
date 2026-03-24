import { env } from '@/lib/env'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { SYNCABLE_STATUSES } from '@/lib/integrations/status-model'
import { decryptToken, encryptToken, assertEncryptionReady } from '@/lib/integrations/token-crypto'
import {
  INT_CRYPTO_001_DECRYPT_FAILED,
  INT_CRYPTO_002_ENCRYPT_FAILED,
  INT_PROVIDER_003_REFRESH_FAILED,
} from '@/lib/integrations/errors'
import { logIntegration, logConfigError } from '@/lib/integrations/observability'
import { refreshGoogleToken } from '@/lib/integrations/token-refresh'
import {
  registerSyncHandler, dispatchCronSync, validateSyncHandlers,
  type SyncIntegrationRow, type StatusCallback,
} from '@/lib/integrations/sync-dispatch'
import type { AdsMetrics, AppDatabase } from '@/lib/types/app-database'
import type {
  GoogleAdsSearchResult,
  GoogleAdsSearchStreamResponse,
  MetaAction,
  MetaInsightsPage,
  ShopifyOrder,
  ShopifyOrdersResponse,
  YampiOrderApi,
  YampiOrdersResponse,
} from '@/lib/types/external-apis'
import { parseYampiOrder, aggregateOrdersToMetrics } from '@/lib/yampi/parser'
import { toBrazilDate, brazilDayStart, brazilDayEnd } from '@/lib/date-utils'

let _supabase: ReturnType<typeof createClient<AppDatabase>> | null = null
function getSupabase() {
  if (!_supabase) {
    _supabase = createClient<AppDatabase>(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.SUPABASE_SERVICE_ROLE_KEY,
    )
  }
  return _supabase
}

export const maxDuration = 300 // 5 min (Vercel Pro)

type IntegrationRow = SyncIntegrationRow

type AdsMetricUpsert = Partial<AdsMetrics> & {
  workspace_id: string
  provider: string
  date: string
  campaign_id: string
  campaign_name: string
}

function toNumber(value: string | number | undefined | null): number {
  return Number(value ?? 0)
}


export async function GET(req: NextRequest) {
  // ── Auth: CRON_SECRET ──
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const now = new Date()
  assertEncryptionReady()

  // ── Validate all cron_sync providers have handlers registered ──
  const missingHandlers = validateSyncHandlers()
  if (missingHandlers.length > 0) {
    logConfigError('INT-CONFIG-FATAL', 'cron', `Missing sync handlers: ${missingHandlers.join(', ')}`)
    return NextResponse.json(
      { error: `Missing sync handlers: ${missingHandlers.join(', ')}` },
      { status: 500 },
    )
  }

  const threeDaysAgo = new Date(now)
  threeDaysAgo.setDate(threeDaysAgo.getDate() - 3)
  const dateFrom = toBrazilDate(threeDaysAgo)
  const dateTo = toBrazilDate(now)

  logIntegration('cron_start', { message: `Sync ${dateFrom} → ${dateTo}` })

  // ── Busca todas as integrações ativas ──
  const { data: integrations, error: fetchErr } = await getSupabase()
    .from('workspace_integrations')
    .select('workspace_id, provider, access_token, account_id, refresh_token, token_expires_at')
    .in('status', [...SYNCABLE_STATUSES])

  if (fetchErr || !integrations?.length) {
    logIntegration('cron_no_integrations', { level: 'info', message: `No active integrations: ${fetchErr?.message ?? 'none found'}` })
    return NextResponse.json({ synced: {}, message: 'No active integrations' })
  }

  // Decrypt tokens at read boundary — structured error on failure
  const typedIntegrations: IntegrationRow[] = []
  for (const int of (integrations ?? [])) {
    try {
      typedIntegrations.push({
        ...(int as IntegrationRow),
        access_token: int.access_token ? decryptToken(int.access_token as string) : null,
        refresh_token: int.refresh_token ? decryptToken(int.refresh_token as string) : null,
      })
    } catch (decryptErr) {
      logIntegration('decrypt_failed', {
          level: 'fatal',
          provider: (int as IntegrationRow).provider,
          workspace_id: (int as IntegrationRow).workspace_id,
          code: INT_CRYPTO_001_DECRYPT_FAILED.code,
          message: INT_CRYPTO_001_DECRYPT_FAILED.opsMessage,
          data: { detail: String(decryptErr) },
        })
    }
  }

  // ── Status callback: writes sync result status to DB ──
  const onStatus: StatusCallback = async (wsId, provider, status) => {
    await getSupabase().from('workspace_integrations').update({
      status,
      updated_at: new Date().toISOString(),
    }).eq('workspace_id', wsId).eq('provider', provider)
  }

  // ── Dispatch via registry-governed sync-dispatch module ──
  const { results, errors, circuitsBroken, backedOff, statusUpdates } = await dispatchCronSync(typedIntegrations, dateFrom, dateTo, 5, onStatus)

  logIntegration('cron_done', { message: 'Cron completed', data: { results, errors: errors.length, circuitsBroken, backedOff, statusUpdates: statusUpdates.length } })
  return NextResponse.json({
    synced: results,
    ...(errors.length ? { errors } : {}),
    ...(circuitsBroken.length ? { circuits_broken: circuitsBroken } : {}),
    ...(backedOff.length ? { backed_off: backedOff } : {}),
  })
}

// ── Meta Ads ──
async function syncMeta(workspaceId: string, integration: IntegrationRow, since: string, until: string): Promise<number> {
  const accountIdClean = (integration.account_id ?? '').replace(/^act_/, '')

  let url: string | null =
    `https://graph.facebook.com/v22.0/act_${accountIdClean}/insights?` +
    `fields=campaign_id,campaign_name,adset_id,adset_name,spend,impressions,clicks,actions,action_values,cpm,cpc,ctr` +
    `&time_range={"since":"${since}","until":"${until}"}` +
    `&time_increment=1&level=campaign&limit=100` +
    `&access_token=${integration.access_token}`

  const allRows: AdsMetricUpsert[] = []

  while (url) {
    const res: Response = await fetch(url, { signal: AbortSignal.timeout(30000) })
    const data = await res.json() as MetaInsightsPage
    if (data.error) throw new Error(data.error.message)

    for (const row of data.data || []) {
      const actions = row.actions || []
      const actionValues = row.action_values || []
      const purchases = actions.find((action: MetaAction) => action.action_type === 'purchase')
      const purchaseValue = actionValues.find((action: MetaAction) => action.action_type === 'purchase')
      const pageViews = actions.find((action: MetaAction) => action.action_type === 'landing_page_view') || actions.find((action: MetaAction) => action.action_type === 'page_view')
      const outboundClicks = actions.find((action: MetaAction) => action.action_type === 'link_click')
      const addToCart = actions.find((action: MetaAction) => action.action_type === 'add_to_cart')
      const initiateCheckout = actions.find((action: MetaAction) => action.action_type === 'initiate_checkout')
      const addPaymentInfo = actions.find((action: MetaAction) => action.action_type === 'add_payment_info')
      const spend = toNumber(row.spend)
      const revenue = toNumber(purchaseValue?.value)

      allRows.push({
        workspace_id: workspaceId, provider: 'meta_ads', date: row.date_start || '',
        campaign_id: row.campaign_id || '', campaign_name: row.campaign_name || '',
        adset_id: row.adset_id || null, adset_name: row.adset_name || null,
        spend, impressions: parseInt(String(row.impressions || '0')), clicks: parseInt(String(row.clicks || '0')),
        conversions: parseInt(String(purchases?.value || '0')), revenue,
        cpm: toNumber(row.cpm), cpc: toNumber(row.cpc), ctr: toNumber(row.ctr),
        roas: spend > 0 ? revenue / spend : 0,
        page_views: parseInt(String(pageViews?.value || '0')),
        outbound_clicks: parseInt(String(outboundClicks?.value || '0')),
        add_to_cart: parseInt(String(addToCart?.value || '0')),
        initiate_checkout: parseInt(String(initiateCheckout?.value || '0')),
        add_payment_info: parseInt(String(addPaymentInfo?.value || '0')),
        synced_at: new Date().toISOString(),
      })
    }

    url = data.paging?.next ?? null
  }

  if (allRows.length > 0) {
    await getSupabase().from('ads_metrics').delete()
      .eq('workspace_id', workspaceId).eq('provider', 'meta_ads')
      .gte('date', since).lte('date', until)

    for (let i = 0; i < allRows.length; i += 500) {
      await getSupabase().from('ads_metrics').insert(allRows.slice(i, i + 500))
    }
  }

  return allRows.length
}

// ── Google Ads ──
async function syncGoogle(workspaceId: string, integration: IntegrationRow, since: string, until: string): Promise<number> {
  // Refresh token if needed (centralized via token-refresh.ts)
  const tokenResult = await refreshGoogleToken(
    {
      workspace_id: workspaceId,
      provider: 'google_ads',
      access_token: integration.access_token,
      refresh_token: integration.refresh_token,
      token_expires_at: integration.token_expires_at,
    },
    {
      transformBeforePersist: (plain) => {
        try { return encryptToken(plain) }
        catch (encErr) {
          logIntegration('encrypt_failed', { level: 'fatal', provider: 'google_ads', workspace_id: workspaceId, code: INT_CRYPTO_002_ENCRYPT_FAILED.code, message: INT_CRYPTO_002_ENCRYPT_FAILED.opsMessage, data: { detail: String(encErr) } })
          throw encErr
        }
      },
      supabaseClient: getSupabase(),
    },
  )
  if (!tokenResult.ok) {
    throw new Error(`[${INT_PROVIDER_003_REFRESH_FAILED.code}] Google token refresh failed: ${tokenResult.error ?? tokenResult.reason}`)
  }
  const accessToken = tokenResult.access_token

  if (!integration.account_id) {
    throw new Error('Google Ads integration missing account_id')
  }
  const customerId = integration.account_id.replace(/-/g, '')
  const loginCustomerId = (env.GOOGLE_ADS_MCC_ID ?? '').replace(/-/g, '') || customerId

  // Defense in depth: validate date format before GAQL interpolation
  if (!/^\d{4}-\d{2}-\d{2}$/.test(since) || !/^\d{4}-\d{2}-\d{2}$/.test(until)) {
    throw new Error(`Invalid date format: since=${since}, until=${until}`)
  }

  const query = `SELECT campaign.id, campaign.name, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions, metrics.conversions_value, metrics.ctr, metrics.average_cpc, metrics.average_cpm, segments.date FROM campaign WHERE segments.date BETWEEN '${since}' AND '${until}' AND campaign.status != 'REMOVED' ORDER BY segments.date`

  const searchRes = await fetch(
    `https://googleads.googleapis.com/v23/customers/${customerId}/googleAds:searchStream`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'developer-token': env.GOOGLE_ADS_DEVELOPER_TOKEN ?? '',
        'login-customer-id': loginCustomerId,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(30000),
    },
  )
  const searchData = await searchRes.json() as GoogleAdsSearchStreamResponse
  if (!Array.isArray(searchData) && searchData.error) {
    throw new Error(searchData.error.message)
  }

  const results = Array.isArray(searchData)
    ? (searchData[0]?.results ?? [])
    : (searchData.results ?? [])
  const rows = results.map((result: GoogleAdsSearchResult): AdsMetricUpsert => {
    const spend = Number(result.metrics?.costMicros || 0) / 1_000_000
    const revenue = parseFloat(String(result.metrics?.conversionsValue || '0'))
    return {
      workspace_id: workspaceId, provider: 'google_ads', date: result.segments?.date || '',
      campaign_id: result.campaign?.id?.toString() || '', campaign_name: result.campaign?.name || '',
      adset_id: null, adset_name: null, spend,
      impressions: parseInt(String(result.metrics?.impressions || '0')),
      clicks: parseInt(String(result.metrics?.clicks || '0')),
      conversions: Math.round(parseFloat(String(result.metrics?.conversions || '0'))),
      revenue, cpm: Number(result.metrics?.averageCpm || 0) / 1_000_000,
      cpc: Number(result.metrics?.averageCpc || 0) / 1_000_000,
      ctr: parseFloat(String(result.metrics?.ctr || '0')) * 100,
      roas: spend > 0 ? revenue / spend : 0,
      synced_at: new Date().toISOString(),
    }
  }).filter((row) => row.date && row.campaign_id)

  if (rows.length > 0) {
    await getSupabase().from('ads_metrics').delete()
      .eq('workspace_id', workspaceId).eq('provider', 'google_ads')
      .gte('date', since).lte('date', until)
    await getSupabase().from('ads_metrics').insert(rows)
  }

  return rows.length
}

// ── Shopify ──
async function syncShopify(workspaceId: string, integration: IntegrationRow, since: string, until: string): Promise<number> {
  if (!integration.account_id || !integration.access_token) {
    throw new Error('Shopify integration missing account_id or access_token')
  }
  const domain = integration.account_id
  const allOrders: ShopifyOrder[] = []
  let pageUrl: string | null =
    `https://${domain}/admin/api/2026-01/orders.json?status=any&financial_status=paid&created_at_min=${brazilDayStart(since)}&created_at_max=${brazilDayEnd(until)}&limit=250`

  while (pageUrl) {
    const res: Response = await fetch(pageUrl, {
      headers: { 'X-Shopify-Access-Token': integration.access_token },
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) throw new Error(`Shopify API ${res.status}`)

    const data = await res.json() as ShopifyOrdersResponse
    allOrders.push(...(data.orders || []))

    const linkHeader = res.headers.get('link')
    const nextMatch = linkHeader?.match(/<([^>]+)>;\s*rel="next"/)
    pageUrl = nextMatch ? nextMatch[1] : null
  }

  const dailyMap = new Map<string, { revenue: number; orders: number; items_sold: number }>()
  for (const order of allOrders) {
    const date = order.created_at?.slice(0, 10)
    if (!date) continue
    const existing = dailyMap.get(date) ?? { revenue: 0, orders: 0, items_sold: 0 }
    existing.revenue += parseFloat(String(order.subtotal_price || order.total_price || '0'))
    existing.orders += 1
    existing.items_sold += (order.line_items || []).reduce((sum: number, lineItem) => sum + (lineItem.quantity || 0), 0)
    dailyMap.set(date, existing)
  }

  const rows = Array.from(dailyMap.entries()).map(([date, d]) => ({
    workspace_id: workspaceId, provider: 'shopify', date,
    revenue: d.revenue, orders: d.orders, items_sold: d.items_sold,
    avg_ticket: d.orders > 0 ? d.revenue / d.orders : 0,
    sessions: 0, conversion_rate: 0,
    synced_at: new Date().toISOString(),
  }))

  await getSupabase().from('ecommerce_metrics').delete()
    .eq('workspace_id', workspaceId).eq('provider', 'shopify')
    .gte('date', since).lte('date', until)

  if (rows.length > 0) {
    for (let i = 0; i < rows.length; i += 500) {
      await getSupabase().from('ecommerce_metrics').insert(rows.slice(i, i + 500))
    }
  }

  return rows.length
}

// ── Yampi ──
const DEFAULT_YAMPI_ALIAS = 'denavita-vitaminas-e-suplementos-ltda'
const yampiHeaders = {
  'User-Token': env.YAMPI_TOKEN ?? '',
  'User-Secret-Key': env.YAMPI_SECRET_KEY ?? '',
  'Accept': 'application/json',
}

async function syncYampi(workspaceId: string, accountId: string | null, since: string, until: string): Promise<number> {
  const alias = accountId || DEFAULT_YAMPI_ALIAS
  const allOrders: YampiOrderApi[] = []
  let page = 1

  while (page <= 200) {
    const url =
      `https://api.yampi.io/v2/${alias}/orders?limit=100&page=${page}` +
      `&created_at_gteq=${since}&created_at_lteq=${until}` +
      `&include=items,transactions`

    const res: Response = await fetch(url, {
      headers: yampiHeaders,
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) throw new Error(`Yampi API ${res.status}`)

    const json = await res.json() as YampiOrdersResponse
    const orders = json.data || []
    allOrders.push(...orders)

    const lastPage = json.meta?.pagination?.last_page ?? json.meta?.last_page ?? page
    if (page >= lastPage || orders.length === 0) break
    page++
  }

  // Guard: if API returned nothing, preserve existing metrics
  if (allOrders.length === 0) {
    logIntegration('yampi_zero_orders', { level: 'info', provider: 'yampi', workspace_id: workspaceId, message: '0 orders returned — skipping metrics' })
    return 0
  }

  const orderRows = allOrders.map((order) => parseYampiOrder(order, workspaceId))

  if (orderRows.length > 0) {
    for (let i = 0; i < orderRows.length; i += 200) {
      await getSupabase().from('yampi_orders').upsert(
        orderRows.slice(i, i + 200),
        { onConflict: 'workspace_id,order_id' },
      )
    }
  }

  const metricRows = aggregateOrdersToMetrics(orderRows, workspaceId)

  await getSupabase().from('yampi_metrics').delete()
    .eq('workspace_id', workspaceId).gte('date', since).lte('date', until)

  if (metricRows.length > 0) {
    for (let i = 0; i < metricRows.length; i += 500) {
      await getSupabase().from('yampi_metrics').insert(metricRows.slice(i, i + 500))
    }
  }

  return metricRows.length
}

// ── Register sync handlers with the dispatch module ──
// The registry's cron_sync flag governs whether each provider runs.
// Adding a new provider = implement syncXxx() + registerSyncHandler().
registerSyncHandler('meta_ads', syncMeta)
registerSyncHandler('google_ads', syncGoogle)
registerSyncHandler('shopify', syncShopify)
registerSyncHandler('yampi', (wsId, int, from, to) => syncYampi(wsId, int.account_id, from, to))
