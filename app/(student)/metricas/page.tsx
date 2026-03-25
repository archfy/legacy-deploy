import { Suspense } from 'react'
import { SYNCABLE_STATUSES } from '@/lib/integrations/status-model'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { AdsMetrics, YampiMetrics, YampiOrders, WorkspaceIntegration } from '@/lib/types/app-database'
import { resolveWorkspace } from '@/lib/resolve-workspace'
import MetricsClient from './MetricsClient'

export const metadata = { title: 'Métricas — BrandLegacy' }

const ADS_METRICS_SELECT = 'id, date, campaign_id, campaign_name, spend, impressions, clicks, conversions, revenue, cpm, cpc, ctr, roas, page_views, outbound_clicks, add_to_cart, initiate_checkout, add_payment_info'
const YAMPI_METRICS_SELECT = 'date, revenue, orders, avg_ticket, checkout_conversion, pix_approval_rate, cancellation_rate'
const YAMPI_ORDERS_SELECT = 'order_id, date, status, payment_method, coupon_code, state, revenue, items'

function normalizeAdsMetrics(rows: AdsMetrics[]) {
  return rows.flatMap((row) => {
    if (!row.campaign_id || !row.campaign_name) return []
    return [{
      id: row.id,
      date: row.date,
      campaign_id: row.campaign_id,
      campaign_name: row.campaign_name,
      spend: Number(row.spend ?? 0),
      impressions: Number(row.impressions ?? 0),
      clicks: Number(row.clicks ?? 0),
      conversions: Number(row.conversions ?? 0),
      revenue: Number(row.revenue ?? 0),
      cpm: Number(row.cpm ?? 0),
      cpc: Number(row.cpc ?? 0),
      ctr: Number(row.ctr ?? 0),
      roas: Number(row.roas ?? 0),
      page_views: Number(row.page_views ?? 0),
      outbound_clicks: Number(row.outbound_clicks ?? 0),
      add_to_cart: Number(row.add_to_cart ?? 0),
      initiate_checkout: Number(row.initiate_checkout ?? 0),
      add_payment_info: Number(row.add_payment_info ?? 0),
    }]
  })
}

function normalizeYampiMetrics(rows: YampiMetrics[]) {
  return rows.map((row) => ({
    date: row.date,
    revenue: Number(row.revenue ?? 0),
    orders: Number(row.orders ?? 0),
    avg_ticket: Number(row.avg_ticket ?? 0),
    checkout_conversion: Number(row.checkout_conversion ?? 0),
    pix_approval_rate: Number(row.pix_approval_rate ?? 0),
    cancellation_rate: Number(row.cancellation_rate ?? 0),
  }))
}

function normalizeYampiOrders(rows: YampiOrders[]) {
  return rows.map((row) => ({
    order_id: row.order_id,
    date: row.date,
    status: row.status,
    payment_method: row.payment_method,
    coupon_code: row.coupon_code,
    state: row.state,
    revenue: Number(row.revenue ?? 0),
    items: row.items ?? [],
  }))
}

export default async function MetricasPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { tab } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const adminSupabase = createAdminClient()

  const resolvedWs = await resolveWorkspace(user.id)
  const workspaces = resolvedWs ? [{ id: resolvedWs.id, name: resolvedWs.name }] : []

  if (workspaces.length === 0) {
    return (
      <div className="animate-fade-in">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-text-primary">Métricas</h1>
          <p className="text-text-secondary mt-1">Dashboard de performance.</p>
        </div>
        <div className="bg-bg-card border border-border rounded-xl p-16 text-center">
          <p className="text-text-muted">Você ainda não está vinculado a um workspace.</p>
        </div>
      </div>
    )
  }

  const ws = workspaces[0]

  // Busca integrações ativas
  const { data: metaIntegration } = await adminSupabase
    .from('workspace_integrations')
    .select('status, account_id, account_name')
    .eq('workspace_id', ws.id)
    .eq('provider', 'meta_ads')
    .in('status', [...SYNCABLE_STATUSES])
    .single()

  const { data: googleIntegration } = await adminSupabase
    .from('workspace_integrations')
    .select('status, account_id, account_name')
    .eq('workspace_id', ws.id)
    .eq('provider', 'google_ads')
    .in('status', [...SYNCABLE_STATUSES])
    .single()

  const { data: yampiIntegration } = await adminSupabase
    .from('workspace_integrations')
    .select('status, account_id, account_name')
    .eq('workspace_id', ws.id)
    .eq('provider', 'yampi')
    .in('status', [...SYNCABLE_STATUSES])
    .single()

  const typedMetaIntegration = metaIntegration as Pick<WorkspaceIntegration, 'account_id' | 'account_name'> | null
  const typedGoogleIntegration = googleIntegration as Pick<WorkspaceIntegration, 'account_id' | 'account_name'> | null
  const typedYampiIntegration = yampiIntegration as Pick<WorkspaceIntegration, 'account_id' | 'account_name'> | null

  const isMetaConnected = !!typedMetaIntegration?.account_id
  const isGoogleConnected = !!typedGoogleIntegration?.account_id
  const isYampiConnected = !!typedYampiIntegration?.account_id

  // Check GA4 integration (linked from google_ads callback)
  const { data: ga4Check } = await adminSupabase
    .from('workspace_integrations')
    .select('id')
    .eq('workspace_id', ws.id)
    .eq('provider', 'ga4')
    .in('status', [...SYNCABLE_STATUSES])
    .limit(1)
  const hasGa4 = (ga4Check?.length ?? 0) > 0

  // Busca 180 dias de métricas
  const since = new Date()
  since.setDate(since.getDate() - 180)
  const sinceStr = since.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

  const [
    { data: metaMetrics },
    { data: googleMetrics },
    { data: yampiMetrics },
    { data: yampiOrders },
  ] = await Promise.all([
    adminSupabase
      .from('ads_metrics')
      .select(ADS_METRICS_SELECT)
      .eq('workspace_id', ws.id)
      .eq('provider', 'meta_ads')
      .gte('date', sinceStr)
      .order('date', { ascending: false })
      .limit(5000),
    adminSupabase
      .from('ads_metrics')
      .select(ADS_METRICS_SELECT)
      .eq('workspace_id', ws.id)
      .eq('provider', 'google_ads')
      .gte('date', sinceStr)
      .order('date', { ascending: false })
      .limit(5000),
    adminSupabase
      .from('yampi_metrics')
      .select(YAMPI_METRICS_SELECT)
      .eq('workspace_id', ws.id)
      .gte('date', sinceStr)
      .order('date', { ascending: false })
      .limit(365),
    adminSupabase
      .from('yampi_orders')
      .select(YAMPI_ORDERS_SELECT)
      .eq('workspace_id', ws.id)
      .gte('date', sinceStr)
      .order('date', { ascending: false })
      .limit(5000),
  ])

  const accountNames = [...new Set(
    [metaIntegration?.account_name, googleIntegration?.account_name, yampiIntegration?.account_name]
      .filter((name): name is string => !!name && name !== ws.name)
  )].join(' · ')

  const normalizedMetaMetrics = normalizeAdsMetrics((metaMetrics ?? []) as AdsMetrics[])
  const normalizedGoogleMetrics = normalizeAdsMetrics((googleMetrics ?? []) as AdsMetrics[])
  const normalizedYampiMetrics = normalizeYampiMetrics((yampiMetrics ?? []) as YampiMetrics[])
  const normalizedYampiOrders = normalizeYampiOrders((yampiOrders ?? []) as YampiOrders[])

  return (
    <div className="animate-fade-in">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-text-primary">Métricas</h1>
        <p className="text-text-secondary mt-1">
          Dashboard de performance — {ws.name}
          {accountNames && ` · ${accountNames}`}
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-text-muted py-4">Carregando métricas...</p>}>
        <MetricsClient
          workspaceId={ws.id}
          isMetaConnected={isMetaConnected}
          isGoogleConnected={isGoogleConnected}
          isYampiConnected={isYampiConnected}
          hasGa4={hasGa4}
          metaMetrics={normalizedMetaMetrics}
          googleMetrics={normalizedGoogleMetrics}
          yampiMetrics={normalizedYampiMetrics}
          yampiOrders={normalizedYampiOrders}
          initialTab={(tab as 'meta' | 'google' | 'yampi' | 'influenciadores') || undefined}
        />
      </Suspense>
    </div>
  )
}
