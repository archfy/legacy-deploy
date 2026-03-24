import { logIntegration } from '@/lib/integrations/observability'
import { parseBody, schemas } from '@/lib/api-schemas'
import { SYNCABLE_STATUSES } from '@/lib/integrations/status-model'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { toBrazilDate } from '@/lib/date-utils'
import { getErrorMessage } from '@/lib/error-utils'
import type { AdsMetrics, WorkspaceIntegration } from '@/lib/types/app-database'
import type { MetaInsightsPage, MetaAction, MetaInsightRow } from '@/lib/types/external-apis'

export const maxDuration = 300 // 5 min (Vercel Pro)

type MetaApiError = {
  url_called: string
  http_status: number
  chunk: string
  error_type?: string
  error_code?: number
  error_subcode?: number
  message?: string
  fbtrace_id?: string
}

type IntegrationMetadata = {
  last_sync_ts?: number | string
  last_sync?: string
}

type AdsMetricUpsert = Partial<AdsMetrics> & {
  workspace_id: string
  provider: string
  date: string
  campaign_id: string
  campaign_name: string
}

function nowMs() {
  return new Date().getTime()
}

function daysAgoDate(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date
}

function getDateChunks(since: string, until: string): { since: string; until: string }[] {
  const chunks: { since: string; until: string }[] = []
  const start = new Date(since + 'T12:00:00-03:00')
  const end = new Date(until + 'T12:00:00-03:00')
  const chunkDays = 30

  while (start <= end) {
    const chunkEnd = new Date(start)
    chunkEnd.setUTCDate(chunkEnd.getUTCDate() + chunkDays - 1)
    if (chunkEnd > end) chunkEnd.setTime(end.getTime())

    chunks.push({
      since: toBrazilDate(start),
      until: toBrazilDate(chunkEnd),
    })

    start.setUTCDate(start.getUTCDate() + chunkDays)
  }

  return chunks
}

// Fetch all pages for a single date chunk from Meta API
async function fetchChunk(
  chunk: { since: string; until: string },
  accountIdClean: string,
  accessToken: string,
  workspace_id: string,
): Promise<AdsMetricUpsert[]> {
  const rows: AdsMetricUpsert[] = []
  let url: string | null =
    `https://graph.facebook.com/v22.0/act_${accountIdClean}/insights?` +
    `fields=campaign_id,campaign_name,adset_id,adset_name,spend,impressions,clicks,actions,action_values` +
    `&time_range={"since":"${chunk.since}","until":"${chunk.until}"}` +
    `&time_increment=1` +
    `&level=campaign` +
    `&limit=500` +
    `&access_token=${accessToken}`

  while (url) {
    const pageRes: Response = await fetch(url, { signal: AbortSignal.timeout(15000) })
    const data = await pageRes.json() as MetaInsightsPage

    if (data.error) {
      const urlForLog = url.replace(/access_token=[^&]+/, 'access_token=REDACTED')
      const metaError: MetaApiError = {
        url_called: urlForLog,
        http_status: pageRes.status,
        chunk: `${chunk.since}→${chunk.until}`,
        error_type: data.error.type,
        error_code: data.error.code,
        error_subcode: data.error.error_subcode,
        message: data.error.message,
        fbtrace_id: data.error.fbtrace_id,
      }
      logIntegration('meta_sync_error', { level: 'error', provider: 'meta', message: `meta_sync_error` })
      throw metaError
    }

    rows.push(...(data.data || []).map((row: MetaInsightRow) => {
      const actions = row.actions || []
      const actionValues = row.action_values || []
      const purchases = actions.find((action: MetaAction) => action.action_type === 'purchase')
      const purchaseValue = actionValues.find((action: MetaAction) => action.action_type === 'purchase')
      const pageViews = actions.find((action: MetaAction) => action.action_type === 'landing_page_view') || actions.find((action: MetaAction) => action.action_type === 'page_view')
      const outboundClicks = actions.find((action: MetaAction) => action.action_type === 'link_click')
      const addToCart = actions.find((action: MetaAction) => action.action_type === 'add_to_cart')
      const initiateCheckout = actions.find((action: MetaAction) => action.action_type === 'initiate_checkout')
      const addPaymentInfo = actions.find((action: MetaAction) => action.action_type === 'add_payment_info')
      const spend = parseFloat(String(row.spend || '0'))
      const impressions = parseInt(String(row.impressions || '0'))
      const clicks = parseInt(String(row.clicks || '0'))
      const revenue = parseFloat(String(purchaseValue?.value || '0'))

      return {
        workspace_id,
        provider: 'meta_ads',
        date: row.date_start || '',
        campaign_id: row.campaign_id || '',
        campaign_name: row.campaign_name || '',
        adset_id: row.adset_id || null,
        adset_name: row.adset_name || null,
        spend,
        impressions,
        clicks,
        conversions: parseInt(String(purchases?.value || '0')),
        revenue,
        cpm: impressions > 0 ? (spend / impressions) * 1000 : 0,
        cpc: clicks > 0 ? spend / clicks : 0,
        ctr: impressions > 0 ? (clicks / impressions) * 100 : 0,
        roas: spend > 0 ? revenue / spend : 0,
        page_views: parseInt(String(pageViews?.value || '0')),
        outbound_clicks: parseInt(String(outboundClicks?.value || '0')),
        add_to_cart: parseInt(String(addToCart?.value || '0')),
        initiate_checkout: parseInt(String(initiateCheckout?.value || '0')),
        add_payment_info: parseInt(String(addPaymentInfo?.value || '0')),
        synced_at: new Date().toISOString(),
      }
    }))

    url = data.paging?.next ?? null
  }

  return rows
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, schemas.syncRequest)
  if (parsed.error) return parsed.error
  const { workspace_id, date_from, date_to, force } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data: integration } = await createAdminClient()
    .from('workspace_integrations')
    .select('access_token, account_id, metadata')
    .eq('workspace_id', workspace_id)
    .eq('provider', 'meta_ads')
    .in('status', [...SYNCABLE_STATUSES])
    .single()

  if (!integration?.account_id) {
    return NextResponse.json({ error: 'Meta not connected or no account' }, { status: 404 })
  }

  const typedIntegration = integration as Pick<WorkspaceIntegration, 'account_id' | 'access_token' | 'metadata'>
  const metadata = (typedIntegration.metadata ?? {}) as IntegrationMetadata
  if (!typedIntegration.account_id) {
    return NextResponse.json({ error: 'Meta not connected or no account' }, { status: 404 })
  }
  if (!typedIntegration.access_token) {
    return NextResponse.json({ error: 'Meta integration missing access token' }, { status: 404 })
  }
  const accountId = typedIntegration.account_id
  const accessToken = typedIntegration.access_token

  // 2-hour cache: skip sync if last sync was recent (unless force=true or custom dates)
  const lastSyncTs = metadata.last_sync_ts ? Number(metadata.last_sync_ts) : null
  if (!force && !date_from && lastSyncTs && nowMs() - lastSyncTs < 2 * 60 * 60 * 1000) {
    return NextResponse.json({
      cached: true,
      last_sync: metadata.last_sync,
      message: 'Last sync was less than 2 hours ago',
    })
  }

  // Smart sync: re-fetch last 3 days if previously synced, else full 180 days
  const lastSync = metadata.last_sync
  const fallbackSince = toBrazilDate(daysAgoDate(180))
  const smartSince = lastSync
    ? toBrazilDate(daysAgoDate(3))
    : fallbackSince
  const since = date_from || smartSince
  const until = date_to || toBrazilDate()

  logIntegration('meta_sync_log', { provider: 'meta', message: `meta_sync_log` })

  try {
    const accountIdClean = accountId.replace(/^act_/, '')
    const chunks = getDateChunks(since, until)

    // Fetch all chunks in parallel
    const results = await Promise.all(
      chunks.map((chunk) => fetchChunk(chunk, accountIdClean, accessToken, workspace_id))
    )
    const allRows = results.flat()

    if (allRows.length > 0) {
      // Delete existing rows in range then insert
      await createAdminClient()
        .from('ads_metrics')
        .delete()
        .eq('workspace_id', workspace_id)
        .eq('provider', 'meta_ads')
        .gte('date', since)
        .lte('date', until)

      for (let i = 0; i < allRows.length; i += 500) {
        const batch = allRows.slice(i, i + 500)
        const { error: insertError } = await createAdminClient().from('ads_metrics').insert(batch)
        if (insertError) {
          logIntegration('meta_sync_error', { level: 'error', provider: 'meta', message: `meta_sync_error` })
        }
      }
    }

    // Update last_sync + last_sync_ts in metadata
    const existingMeta = metadata
    await createAdminClient()
      .from('workspace_integrations')
      .update({ metadata: { ...existingMeta, last_sync: toBrazilDate(), last_sync_ts: nowMs() } })
      .eq('workspace_id', workspace_id)
      .eq('provider', 'meta_ads')

    return NextResponse.json({ synced: allRows.length, period: { since, until }, smart: !!lastSync, chunks: chunks.length })
  } catch (error: unknown) {
    // If it's a Meta API error object (thrown from fetchChunk)
    if (error && typeof error === 'object' && 'error_type' in error) {
      return NextResponse.json({ error: 'Meta API error', meta_error: error }, { status: 502 })
    }
    const message = getErrorMessage(error)
    logIntegration('meta_sync_error', { level: 'error', provider: 'meta', message: `meta_sync_error` })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
