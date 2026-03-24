import { logIntegration } from '@/lib/integrations/observability'
import { parseBody, schemas } from '@/lib/api-schemas'
import { env } from '@/lib/env'
import { SYNCABLE_STATUSES } from '@/lib/integrations/status-model'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseYampiOrder, aggregateOrdersToMetrics } from '@/lib/yampi/parser'
import { getErrorMessage } from '@/lib/error-utils'
import type { YampiOrderApi, YampiOrdersResponse } from '@/lib/types/external-apis'

export const maxDuration = 300 // 5 min (Vercel Pro)

const DEFAULT_ALIAS = 'denavita-vitaminas-e-suplementos-ltda'

const yampiHeaders = {
  'User-Token': env.YAMPI_TOKEN ?? '',
  'User-Secret-Key': env.YAMPI_SECRET_KEY ?? '',
  'Accept': 'application/json',
  'Content-Type': 'application/json',
  'User-Agent': 'BrandLegacy/1.0',
}

function daysAgoDate(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, schemas.syncRequest)
  if (parsed.error) return parsed.error
  const { workspace_id, date_from, date_to } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const supabase = createAdminClient()

  const { data: integration } = await supabase
    .from('workspace_integrations')
    .select('status, account_id')
    .eq('workspace_id', workspace_id)
    .eq('provider', 'yampi')
    .in('status', [...SYNCABLE_STATUSES])
    .single()

  if (!integration) {
    return NextResponse.json({ error: 'Yampi not connected' }, { status: 404 })
  }

  // Read alias from integration record (stored at connect time); fall back for legacy
  const ALIAS = integration.account_id || DEFAULT_ALIAS

  const fallbackSince = daysAgoDate(180)
  const since = date_from || fallbackSince.toLocaleDateString('sv-SE')
  const until = date_to || new Date().toLocaleDateString('sv-SE')

  // yampi sync started

  try {
    // ── 1. Fetch all orders paginated ──
    const allOrders: YampiOrderApi[] = []
    let page = 1
    const MAX_PAGES = 200

    while (page <= MAX_PAGES) {
      const url =
        `https://api.yampi.io/v2/${ALIAS}/orders?limit=100&page=${page}` +
        `&created_at_gteq=${since}&created_at_lteq=${until}` +
        `&include=items,transactions`

      const res: Response = await fetch(url, {
        headers: yampiHeaders,
        signal: AbortSignal.timeout(15000),
      })

      if (!res.ok) {
        const errText = await res.text()
        logIntegration('yampi_sync_error', { level: 'error', provider: 'yampi', message: errText })
        break
      }

      const json = await res.json() as YampiOrdersResponse
      const orders = json.data || []
      allOrders.push(...orders)

      // Check if there are more pages
      const lastPage = json.meta?.pagination?.last_page ?? json.meta?.last_page ?? page
      if (page >= lastPage || orders.length === 0) break
      page++
    }

    // ── Guard: if API returned nothing, preserve existing metrics ──
    if (allOrders.length === 0) {
      logIntegration('yampi_sync_warn', { level: 'warn', provider: 'yampi', message: `yampi_sync_warn` })
      return NextResponse.json({
        synced: 0,
        total_orders: 0,
        period: { since, until },
        message: 'API unavailable or returned 0 orders — metrics preserved',
      })
    }

    // ── Log distinct raw status aliases (debug — remove after confirming) ──
    logIntegration('yampi_sync_log', { provider: 'yampi', message: `yampi_sync_log` })

    // ── 2. Parse and upsert individual orders ──
    const orderRows = allOrders.map((order) => parseYampiOrder(order, workspace_id))

    // Upsert orders in batches
    if (orderRows.length > 0) {
      for (let i = 0; i < orderRows.length; i += 200) {
        const batch = orderRows.slice(i, i + 200)
        const { error: upsertErr } = await supabase
          .from('yampi_orders')
          .upsert(batch, { onConflict: 'workspace_id,order_id' })
        if (upsertErr) {
          logIntegration('yampi_sync_error', { level: 'error', provider: 'yampi', message: `yampi_sync_error` })
        }
      }
    }

    // ── 3. Aggregate by day for yampi_metrics ──
    const metricRows = aggregateOrdersToMetrics(orderRows, workspace_id)

    // Delete then insert metrics
    await supabase
      .from('yampi_metrics')
      .delete()
      .eq('workspace_id', workspace_id)
      .gte('date', since)
      .lte('date', until)

    if (metricRows.length > 0) {
      for (let i = 0; i < metricRows.length; i += 500) {
        const batch = metricRows.slice(i, i + 500)
        const { error: insertErr } = await supabase
          .from('yampi_metrics')
          .insert(batch)
        if (insertErr) {
          logIntegration('yampi_sync_error', { level: 'error', provider: 'yampi', message: `yampi_sync_error` })
        }
      }
    }

    return NextResponse.json({
      synced: metricRows.length,
      total_orders: allOrders.length,
      period: { since, until },
    })
  } catch (error: unknown) {
    const message = getErrorMessage(error)
    logIntegration('yampi_sync_error', { level: 'error', provider: 'yampi', message: `yampi_sync_error` })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
