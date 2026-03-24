// ═══════════════════════════════════════════════════════════════════════
// lib/performance/db.ts
// Data access for Block 3 — Métricas + Performance subdomains.
// Consolidates queries previously scattered in routes and pages.
// ═══════════════════════════════════════════════════════════════════════

import { createAdminClient } from '@/lib/supabase/admin'
import { getAllProviders } from '@/lib/integrations/provider-registry'
import type { AdsMetrics, YampiMetrics, YampiOrders, WorkspaceIntegration } from '@/lib/types/app-database'
import type { GoogleIntegrationMetadata } from '@/lib/types/external-apis'

// ── Single cast point for RPC calls not in generated Supabase types ──
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RpcClient = { rpc: (fn: string, params: Record<string, unknown>) => Promise<{ data: any; error: { message: string } | null }> }
function adminRpc(): RpcClient { return createAdminClient() as unknown as RpcClient }

// ── Shared constants ─────────────────────────────────────────────────

const SHARED_AUTH_CHILDREN = getAllProviders()
  .filter(p => p.shared_auth_with)
  .map(p => ({ child: p.provider_id, parent: p.shared_auth_with! }))

const ADS_METRICS_SELECT = 'id, date, campaign_id, campaign_name, spend, impressions, clicks, conversions, revenue, cpm, cpc, ctr, roas, page_views, outbound_clicks, add_to_cart, initiate_checkout, add_payment_info'
const YAMPI_METRICS_SELECT = 'date, revenue, orders, avg_ticket, checkout_conversion, pix_approval_rate, cancellation_rate'
const YAMPI_ORDERS_SELECT = 'order_id, date, status, payment_method, coupon_code, state, revenue, items'

// ── Performance RPC ──────────────────────────────────────────────────

export async function fetchPerformanceMetrics(workspaceId: string, dateFrom: string, dateTo: string) {
  const { data, error } = await adminRpc().rpc('get_performance_metrics', {
    p_workspace_id: workspaceId,
    p_date_from: dateFrom,
    p_date_to: dateTo,
  })
  if (error) throw new Error(error.message)
  return data
}

// ── Integrations status ──────────────────────────────────────────────

type IntegrationRow = {
  provider: string; is_active: boolean
  metadata: GoogleIntegrationMetadata | null; last_sync: string | null
}

export async function fetchIntegrationsStatus(workspaceId: string) {
  const { data } = await createAdminClient()
    .from('workspace_integrations')
    .select('provider, is_active, metadata, last_sync')
    .eq('workspace_id', workspaceId)

  return ((data ?? []) as unknown as IntegrationRow[]).map(integration => {
    const isSharedAuthParent = SHARED_AUTH_CHILDREN.some(s => s.parent === integration.provider)
    return {
      provider: integration.provider,
      is_active: integration.is_active,
      has_ga4: isSharedAuthParent && !!integration.metadata?.ga4_property_id,
      last_sync: integration.last_sync,
      last_ga4_sync: isSharedAuthParent ? integration.metadata?.last_ga4_sync ?? null : undefined,
    }
  })
}

// ── Goals from Media Plan ────────────────────────────────────────────

export async function fetchGoalsFromPlan(workspaceId: string) {
  const brNow = new Date(Date.now() - 3 * 60 * 60 * 1000)
  const year = brNow.getUTCFullYear()
  const month = brNow.getUTCMonth() + 1
  const currentDay = brNow.getUTCDate()
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()

  const { data: plan } = await createAdminClient()
    .from('media_plans')
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('year', year)
    .eq('plan_type', 'media')
    .single()

  if (!plan) return null

  const { data: metrics } = await createAdminClient()
    .from('media_plan_metrics')
    .select('metric_key, value_numeric')
    .eq('media_plan_id', plan.id)
    .eq('month', month)
    .eq('is_realizado', false)
    .in('metric_key', ['RECEITA_META', 'SPEND_TOTAL', 'CPS', 'CR', 'AOV', 'ROAS_BILLED', 'SPEND_META', 'SPEND_GOOGLE', 'SPEND_INFLUENCER'])

  if (!metrics || metrics.length === 0) return null

  const m = new Map<string, number>(metrics.map((r: { metric_key: string; value_numeric: number | string | null }) => [r.metric_key, Number(r.value_numeric) || 0]))
  const spendTotal = m.get('SPEND_TOTAL') || ((m.get('SPEND_META') ?? 0) + (m.get('SPEND_GOOGLE') ?? 0) + (m.get('SPEND_INFLUENCER') ?? 0))

  return {
    meta_receita: m.get('RECEITA_META') ?? 0,
    meta_investimento: spendTotal,
    meta_cps: m.get('CPS') ?? 0,
    meta_conversao: m.get('CR') ?? 0,
    meta_ticket: m.get('AOV') ?? 0,
    meta_roas: m.get('ROAS_BILLED') ?? 0,
    days_in_month: daysInMonth,
    current_day: currentDay,
  }
}

// ── Ads Metrics (for metricas page SSR) ──────────────────────────────

export async function fetchAdsMetrics(workspaceId: string, provider: string, since: string, limit = 5000) {
  const { data } = await createAdminClient()
    .from('ads_metrics')
    .select(ADS_METRICS_SELECT)
    .eq('workspace_id', workspaceId)
    .eq('provider', provider)
    .gte('date', since)
    .order('date', { ascending: false })
    .limit(limit)
  return (data ?? []) as AdsMetrics[]
}

export async function fetchYampiMetrics(workspaceId: string, since: string, limit = 365) {
  const { data } = await createAdminClient()
    .from('yampi_metrics')
    .select(YAMPI_METRICS_SELECT)
    .eq('workspace_id', workspaceId)
    .gte('date', since)
    .order('date', { ascending: false })
    .limit(limit)
  return (data ?? []) as YampiMetrics[]
}

export async function fetchYampiOrders(workspaceId: string, since: string, limit = 5000) {
  const { data } = await createAdminClient()
    .from('yampi_orders')
    .select(YAMPI_ORDERS_SELECT)
    .eq('workspace_id', workspaceId)
    .gte('date', since)
    .order('date', { ascending: false })
    .limit(limit)
  return (data ?? []) as YampiOrders[]
}

// ── Normalize helpers (for SSR page) ─────────────────────────────────

export function normalizeAdsMetrics(rows: AdsMetrics[]) {
  return rows.flatMap(row => {
    if (!row.campaign_id || !row.campaign_name) return []
    return [{
      id: row.id, date: row.date,
      campaign_id: row.campaign_id, campaign_name: row.campaign_name,
      spend: Number(row.spend ?? 0), impressions: Number(row.impressions ?? 0),
      clicks: Number(row.clicks ?? 0), conversions: Number(row.conversions ?? 0),
      revenue: Number(row.revenue ?? 0), cpm: Number(row.cpm ?? 0),
      cpc: Number(row.cpc ?? 0), ctr: Number(row.ctr ?? 0), roas: Number(row.roas ?? 0),
      page_views: Number(row.page_views ?? 0), outbound_clicks: Number(row.outbound_clicks ?? 0),
      add_to_cart: Number(row.add_to_cart ?? 0), initiate_checkout: Number(row.initiate_checkout ?? 0),
      add_payment_info: Number(row.add_payment_info ?? 0),
    }]
  })
}

export function normalizeYampiMetrics(rows: YampiMetrics[]) {
  return rows.map(row => ({
    date: row.date,
    revenue: Number(row.revenue ?? 0), orders: Number(row.orders ?? 0),
    avg_ticket: Number(row.avg_ticket ?? 0), checkout_conversion: Number(row.checkout_conversion ?? 0),
    pix_approval_rate: Number(row.pix_approval_rate ?? 0), cancellation_rate: Number(row.cancellation_rate ?? 0),
  }))
}

export function normalizeYampiOrders(rows: YampiOrders[]) {
  return rows.map(row => ({
    order_id: row.order_id, date: row.date, status: row.status,
    payment_method: row.payment_method, coupon_code: row.coupon_code,
    state: row.state, revenue: Number(row.revenue ?? 0), items: row.items ?? [],
  }))
}

// ── Integration check helper ─────────────────────────────────────────

export async function checkIntegrationConnected(workspaceId: string, provider: string) {
  const syncableStatuses = ['connected', 'active', 'synced']
  const { data } = await createAdminClient()
    .from('workspace_integrations')
    .select('status, account_id, account_name')
    .eq('workspace_id', workspaceId)
    .eq('provider', provider)
    .in('status', syncableStatuses)
    .single()
  const typed = data as Pick<WorkspaceIntegration, 'account_id' | 'account_name'> | null
  return { connected: !!typed?.account_id, accountName: typed?.account_name ?? null }
}
