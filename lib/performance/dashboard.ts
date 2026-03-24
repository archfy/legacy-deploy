// ═══════════════════════════════════════════════════════════════════════
// lib/performance/dashboard.ts
// Core dashboard derivation for Block 3 — Performance subdomain.
// Extracted from performance-utils.ts: RawMetrics, deriveMetrics, types.
// ═══════════════════════════════════════════════════════════════════════

import { n } from './format'

// ── Types ────────────────────────────────────────────────────────────

export type RawMetrics = {
  orders_captados: number; receita_captada: number; orders_faturados: number
  receita_faturada: number; orders_cancelled: number; pix_total: number
  pix_paid: number; coupon_orders: number; total_spend: number
  total_impressions: number; total_clicks: number; total_conversions: number
  meta_spend: number; meta_impressions: number; google_spend: number
  ga4_sessions: number; organic_sessions: number; paid_sessions: number
  direct_sessions: number; social_sessions: number; has_ga4: boolean
  shopify_sessions: number; influencer_spend: number; influencer_commission: number
  recurrence: number
}

export const EMPTY_RAW: RawMetrics = {
  orders_captados: 0, receita_captada: 0, orders_faturados: 0, receita_faturada: 0,
  orders_cancelled: 0, pix_total: 0, pix_paid: 0, coupon_orders: 0,
  total_spend: 0, total_impressions: 0, total_clicks: 0, total_conversions: 0,
  meta_spend: 0, meta_impressions: 0, google_spend: 0,
  ga4_sessions: 0, organic_sessions: 0, paid_sessions: 0, direct_sessions: 0,
  social_sessions: 0, has_ga4: false, shopify_sessions: 0,
  influencer_spend: 0, influencer_commission: 0, recurrence: 0,
}

export type DerivedMetrics = ReturnType<typeof deriveMetrics>

export type Integration = {
  provider: string; is_active: boolean; has_ga4: boolean
  last_sync: string | null; last_ga4_sync?: string | null
}

// ── Derivation ───────────────────────────────────────────────────────

export function deriveMetrics(raw: RawMetrics) {
  const investimento_total = n(raw.meta_spend) + n(raw.google_spend) + n(raw.influencer_spend) + n(raw.influencer_commission)
  const totalSessions = raw.has_ga4 ? n(raw.ga4_sessions) : n(raw.shopify_sessions)
  return {
    receita_captada: n(raw.receita_captada),
    receita_faturada: n(raw.receita_faturada),
    orders_captados: n(raw.orders_captados),
    orders_faturados: n(raw.orders_faturados),
    orders_cancelled: n(raw.orders_cancelled),
    approval_rate: n(raw.orders_captados) > 0 ? (n(raw.orders_faturados) / n(raw.orders_captados)) * 100 : 0,
    avg_ticket: n(raw.orders_faturados) > 0 ? n(raw.receita_faturada) / n(raw.orders_faturados) : 0,
    investimento_total,
    roas: investimento_total > 0 ? n(raw.receita_faturada) / investimento_total : 0,
    cac: n(raw.orders_faturados) > 0 ? investimento_total / n(raw.orders_faturados) : 0,
    cpm: n(raw.meta_impressions) > 0 ? (n(raw.meta_spend) / n(raw.meta_impressions)) * 1000 : 0,
    pix_approval: n(raw.pix_total) > 0 ? (n(raw.pix_paid) / n(raw.pix_total)) * 100 : 0,
    total_sessions: totalSessions,
    ga4_organic: n(raw.organic_sessions),
    conversion_rate: totalSessions > 0 ? (n(raw.orders_faturados) / totalSessions) * 100 : 0,
    coupon_orders: n(raw.coupon_orders),
    coupon_pct: n(raw.orders_faturados) > 0 ? (n(raw.coupon_orders) / n(raw.orders_faturados)) * 100 : 0,
    cps: totalSessions > 0 ? investimento_total / totalSessions : 0,
    has_ga4: raw.has_ga4,
  }
}
