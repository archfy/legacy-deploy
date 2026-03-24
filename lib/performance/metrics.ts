// ═══════════════════════════════════════════════════════════════════════
// lib/performance/metrics.ts
// Core metrics aggregation for Block 3 — Métricas subdomain.
// Extracted from MetricsClient.tsx: ads aggregation, yampi aggregation,
// campaign grouping, funnel, KPI computation.
// ═══════════════════════════════════════════════════════════════════════

// ── Types ────────────────────────────────────────────────────────────

export type AdsRow = {
  id: string; date: string; campaign_id: string; campaign_name: string
  spend: number; impressions: number; clicks: number; conversions: number
  revenue: number; cpm: number; cpc: number; ctr: number; roas: number
  page_views?: number; outbound_clicks?: number; add_to_cart?: number
  initiate_checkout?: number; add_payment_info?: number
}

export type YampiMetricRow = {
  date: string; revenue: number; orders: number; avg_ticket: number
  checkout_conversion: number; pix_approval_rate: number; cancellation_rate: number
}

export type YampiOrderRow = {
  order_id: string; date: string; status: string; payment_method: string | null
  coupon_code: string | null; state: string | null; revenue: number
  items: { product_id: string; name: string; quantity: number; price: number }[]
}

export type CampaignRow = {
  name: string; spend: number; revenue: number; impressions: number
  clicks: number; conversions: number; outbound_clicks: number
}

export type EnrichedCampaignRow = CampaignRow & {
  roas: number; cpr: number; cpc: number; ctr: number
}

export type AdsTotals = {
  spend: number; revenue: number; impressions: number; clicks: number; conversions: number
  roas: number; cpa: number; ctr: number; cpm: number; cpc: number; cps: number
  connect_rate: number; conversion_rate: number; page_views: number
  outbound_clicks: number; initiate_checkout: number; add_payment_info: number
  google_cpc: number; google_conversion_rate: number
}

export type FunnelStep = {
  label: string; value: number; cost: number; costLabel: string
}

export type FunnelResult = { steps: FunnelStep[]; maxDropIdx: number } | null

// ── Aggregation ──────────────────────────────────────────────────────

export function aggregateDailyAds(filteredAds: AdsRow[]) {
  const map = new Map<string, { date: string; spend: number; revenue: number; impressions: number; clicks: number; conversions: number }>()
  for (const m of filteredAds) {
    const e = map.get(m.date) ?? { date: m.date, spend: 0, revenue: 0, impressions: 0, clicks: 0, conversions: 0 }
    e.spend += Number(m.spend) || 0
    e.revenue += Number(m.revenue) || 0
    e.impressions += Number(m.impressions) || 0
    e.clicks += Number(m.clicks) || 0
    e.conversions += Number(m.conversions) || 0
    map.set(m.date, e)
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date))
}

export function aggregateCampaigns(filteredAds: AdsRow[]): CampaignRow[] {
  const map = new Map<string, CampaignRow>()
  for (const m of filteredAds) {
    const e = map.get(m.campaign_id) ?? { name: m.campaign_name, spend: 0, revenue: 0, impressions: 0, clicks: 0, conversions: 0, outbound_clicks: 0 }
    e.spend += Number(m.spend) || 0
    e.revenue += Number(m.revenue) || 0
    e.impressions += Number(m.impressions) || 0
    e.clicks += Number(m.clicks) || 0
    e.conversions += Number(m.conversions) || 0
    e.outbound_clicks += Number(m.outbound_clicks) || 0
    map.set(m.campaign_id, e)
  }
  return Array.from(map.values()).sort((a, b) => b.spend - a.spend)
}

export function enrichCampaign(c: CampaignRow, isMeta: boolean): EnrichedCampaignRow {
  const roas = c.spend > 0 ? c.revenue / c.spend : 0
  const cpr = c.conversions > 0 ? c.spend / c.conversions : 0
  const cpc = isMeta
    ? (c.outbound_clicks > 0 ? c.spend / c.outbound_clicks : 0)
    : (c.clicks > 0 ? c.spend / c.clicks : 0)
  const ctr = c.impressions > 0 ? (c.clicks / c.impressions) * 100 : 0
  return { ...c, roas, cpr, cpc, ctr }
}

export type CampSortKey = 'name' | 'spend' | 'revenue' | 'roas' | 'conversions' | 'cpr' | 'ctr' | 'cpc'

export function getCampaignSortValue(row: EnrichedCampaignRow, key: CampSortKey): string | number {
  if (key === 'name') return row.name.toLowerCase()
  return row[key]
}

export function computeAdsTotals(dailyData: ReturnType<typeof aggregateDailyAds>, filteredAds: AdsRow[]): AdsTotals {
  const spend = dailyData.reduce((s, d) => s + d.spend, 0)
  const revenue = dailyData.reduce((s, d) => s + d.revenue, 0)
  const impressions = dailyData.reduce((s, d) => s + d.impressions, 0)
  const clicks = dailyData.reduce((s, d) => s + d.clicks, 0)
  const conversions = dailyData.reduce((s, d) => s + d.conversions, 0)
  const page_views = filteredAds.reduce((s, m) => s + (Number(m.page_views) || 0), 0)
  const outbound_clicks = filteredAds.reduce((s, m) => s + (Number(m.outbound_clicks) || 0), 0)
  const initiate_checkout = filteredAds.reduce((s, m) => s + (Number(m.initiate_checkout) || 0), 0)
  const add_payment_info = filteredAds.reduce((s, m) => s + (Number(m.add_payment_info) || 0), 0)
  const roas = spend > 0 ? revenue / spend : 0
  const cpa = conversions > 0 ? spend / conversions : 0
  const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0
  const cpm = impressions > 0 ? (spend / impressions) * 1000 : 0
  const cpc = outbound_clicks > 0 ? spend / outbound_clicks : 0
  const cps = page_views > 0 ? spend / page_views : 0
  const connect_rate = outbound_clicks > 0 ? (page_views / outbound_clicks) * 100 : 0
  const conversion_rate = page_views > 0 ? (conversions / page_views) * 100 : 0
  const google_cpc = clicks > 0 ? spend / clicks : 0
  const google_conversion_rate = clicks > 0 ? (conversions / clicks) * 100 : 0
  return { spend, revenue, impressions, clicks, conversions, roas, cpa, ctr, cpm, cpc, cps, connect_rate, conversion_rate, page_views, outbound_clicks, initiate_checkout, add_payment_info, google_cpc, google_conversion_rate }
}

// ── Funnel ────────────────────────────────────────────────────────────

export function computeFunnel(totals: AdsTotals): FunnelResult {
  const { outbound_clicks, page_views, initiate_checkout, add_payment_info, conversions, spend } = totals
  if (outbound_clicks === 0 && page_views === 0 && initiate_checkout === 0 && add_payment_info === 0 && conversions === 0) return null
  const steps: FunnelStep[] = [
    { label: 'Cliques no Link', value: outbound_clicks, cost: outbound_clicks > 0 ? spend / outbound_clicks : 0, costLabel: 'CPC' },
    { label: 'Visualização da Página', value: page_views, cost: page_views > 0 ? spend / page_views : 0, costLabel: 'CPS' },
    { label: 'Checkout', value: initiate_checkout, cost: initiate_checkout > 0 ? spend / initiate_checkout : 0, costLabel: 'Custo/Checkout' },
    { label: 'Pagamento', value: add_payment_info, cost: add_payment_info > 0 ? spend / add_payment_info : 0, costLabel: 'Custo/Pgto' },
    { label: 'Compra', value: conversions, cost: conversions > 0 ? spend / conversions : 0, costLabel: 'CPA' },
  ]
  let maxDropIdx = -1
  let maxDrop = 0
  for (let i = 0; i < steps.length - 1; i++) {
    if (steps[i].value > 0) {
      const dropPct = 1 - (steps[i + 1].value / steps[i].value)
      if (dropPct > maxDrop) { maxDrop = dropPct; maxDropIdx = i + 1 }
    }
  }
  return { steps, maxDropIdx }
}

// ── Yampi ─────────────────────────────────────────────────────────────

const PAID_STATUSES = ['paid', 'invoiced', 'shipped', 'delivered']

export type YampiTotals = {
  revenue: number; orders: number; avg_ticket: number
  checkout_conversion: number; pix_approval_rate: number; cancellation_rate: number
}

export function computeYampiTotals(filteredMetrics: YampiMetricRow[]): YampiTotals {
  const revenue = filteredMetrics.reduce((s, m) => s + (Number(m.revenue) || 0), 0)
  const orders = filteredMetrics.reduce((s, m) => s + (Number(m.orders) || 0), 0)
  const avg_ticket = orders > 0 ? revenue / orders : 0
  const totalDays = filteredMetrics.length
  const checkout_conversion = totalDays > 0 ? Math.round(filteredMetrics.reduce((s, m) => s + (Number(m.checkout_conversion) || 0), 0) / totalDays * 100) / 100 : 0
  const pix_approval_rate = totalDays > 0 ? Math.round(filteredMetrics.reduce((s, m) => s + (Number(m.pix_approval_rate) || 0), 0) / totalDays * 100) / 100 : 0
  const cancellation_rate = totalDays > 0 ? Math.round(filteredMetrics.reduce((s, m) => s + (Number(m.cancellation_rate) || 0), 0) / totalDays * 100) / 100 : 0
  return { revenue, orders, avg_ticket, checkout_conversion, pix_approval_rate, cancellation_rate }
}

export function aggregateYampiDaily(filteredOrders: YampiOrderRow[]) {
  const map = new Map<string, number>()
  for (const o of filteredOrders) {
    if (!PAID_STATUSES.includes(o.status)) continue
    map.set(o.date, (map.get(o.date) ?? 0) + (Number(o.revenue) || 0))
  }
  return Array.from(map.entries()).map(([date, revenue]) => ({ date, revenue })).sort((a, b) => a.date.localeCompare(b.date))
}

export function aggregateYampiTopProducts(filteredOrders: YampiOrderRow[], limit = 5) {
  const map = new Map<string, { name: string; quantity: number; revenue: number }>()
  for (const order of filteredOrders) {
    if (!PAID_STATUSES.includes(order.status)) continue
    for (const item of order.items || []) {
      const key = item.product_id || item.name
      const e = map.get(key) ?? { name: item.name, quantity: 0, revenue: 0 }
      e.quantity += item.quantity
      e.revenue += item.price * item.quantity
      map.set(key, e)
    }
  }
  return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue).slice(0, limit)
}

export function aggregateYampiByState(filteredOrders: YampiOrderRow[], limit = 10) {
  const map = new Map<string, { orders: number; revenue: number }>()
  for (const order of filteredOrders) {
    if (!PAID_STATUSES.includes(order.status)) continue
    const state = order.state || 'N/A'
    const e = map.get(state) ?? { orders: 0, revenue: 0 }
    e.orders++; e.revenue += order.revenue
    map.set(state, e)
  }
  return Array.from(map.entries()).map(([state, d]) => ({ state, ...d })).sort((a, b) => b.revenue - a.revenue).slice(0, limit)
}

export function aggregateYampiByPayment(filteredOrders: YampiOrderRow[]) {
  const map = new Map<string, { orders: number; revenue: number }>()
  let totalOrders = 0
  for (const order of filteredOrders) {
    if (!PAID_STATUSES.includes(order.status)) continue
    const pm = (order.payment_method ?? '').toLowerCase()
    const method = pm === 'pix' ? 'PIX' : pm === 'credit_card' ? 'Cartão' : pm === 'boleto' ? 'Boleto' : pm === 'debit_card' ? 'Débito' : (order.payment_method || 'Outro')
    const e = map.get(method) ?? { orders: 0, revenue: 0 }
    e.orders++; e.revenue += order.revenue
    map.set(method, e)
    totalOrders++
  }
  return Array.from(map.entries()).map(([method, d]) => ({ method, ...d, pct: totalOrders > 0 ? (d.orders / totalOrders) * 100 : 0 })).sort((a, b) => b.revenue - a.revenue)
}
