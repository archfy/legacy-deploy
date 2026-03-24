// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/performance.ts
// Core performance computation for Influencers Ops subdomain.
// Extracted from app/api/influencers/performance/route.ts.
// ═══════════════════════════════════════════════════════════════════════

import type { Influencer, InfluencerRenewal, InfluencerSequence, YampiOrders } from '@/lib/types/app-database'
import { round2 } from '@/lib/performance/format'

export const PAID_STATUSES = ['paid', 'invoiced', 'shipped', 'delivered']

export type CouponOrder = Pick<YampiOrders, 'coupon_code' | 'revenue' | 'order_id' | 'date' | 'status'>

export type InfluencerPerformance = {
  id: string; name: string; instagram: string | null; coupon_code: string
  tier: string; fee_type: string; monthly_fee: number; commission_pct: number
  start_date: string | null; end_date: string | null; contract_status: string
  niche: string | null; followers_count: number | null; is_active: boolean; notes: string | null
  total_orders: number; total_revenue: number; avg_ticket: number
  total_cost: number; roas: number | null
  sequences: InfluencerSequence[]; renewals: InfluencerRenewal[]
  prev_orders?: number; prev_revenue?: number
  utm_source: string | null; utm_url: string | null
  utm_medium: string | null; utm_campaign: string | null; utm_full_url: string | null
}

// ── Grouping ─────────────────────────────────────────────────────────

export function groupOrdersByCoupon(orders: CouponOrder[]) {
  const map = new Map<string, CouponOrder[]>()
  for (const o of orders) {
    const code = (o.coupon_code || '').toUpperCase()
    if (!map.has(code)) map.set(code, [])
    map.get(code)!.push(o)
  }
  return map
}

// ── Per-influencer computation ───────────────────────────────────────

export function computeInfluencerPerformance(
  inf: Influencer,
  sequences: InfluencerSequence[],
  renewals: InfluencerRenewal[],
  ordersByCoupon: Map<string, CouponOrder[]>,
  prevOrdersByCoupon: Map<string, CouponOrder[]> | null,
  dateFrom: string,
  dateTo: string,
): InfluencerPerformance {
  const currentRenewal = renewals.find(r => r.is_current)

  const fee_type = currentRenewal?.fee_type || inf.fee_type || 'fixed'
  const monthly_fee = Number(currentRenewal?.monthly_fee ?? inf.monthly_fee) || 0
  const commission_pct = Number(currentRenewal?.commission_pct ?? inf.commission_pct) || 0

  // Sequence-based cost within period
  const seq_cost = sequences.reduce((sum, seq) => {
    const seqCost = Number(seq.cost) || 0
    if (seqCost <= 0) return sum
    if (seq.status === 'published' && seq.published_at) {
      const pubDate = seq.published_at.slice(0, 10)
      if (pubDate >= dateFrom && pubDate <= dateTo) return sum + seqCost
    } else if (seq.scheduled_date) {
      const schedDate = seq.scheduled_date.slice(0, 10)
      if (schedDate >= dateFrom && schedDate <= dateTo) return sum + seqCost
    }
    return sum
  }, 0)

  const code = (inf.coupon_code || '').toUpperCase()
  const orders = ordersByCoupon.get(code) || []
  const total_orders = orders.length
  const total_revenue = orders.reduce((s, o) => s + Number(o.revenue || 0), 0)
  const avg_ticket = total_orders > 0 ? total_revenue / total_orders : 0

  const commission_cost = total_revenue * commission_pct / 100
  const total_cost = seq_cost + commission_cost
  const roas = total_cost > 0 ? Math.round((total_revenue / total_cost) * 10) / 10 : null

  let prev_orders: number | undefined
  let prev_revenue: number | undefined
  if (prevOrdersByCoupon) {
    const prevOrd = prevOrdersByCoupon.get(code) || []
    prev_orders = prevOrd.length
    prev_revenue = round2(prevOrd.reduce((s, o) => s + Number(o.revenue || 0), 0))
  }

  return {
    id: inf.id, name: inf.name, instagram: inf.instagram, coupon_code: inf.coupon_code,
    tier: inf.tier || 'micro', fee_type, monthly_fee, commission_pct,
    start_date: inf.start_date, end_date: inf.end_date,
    contract_status: inf.contract_status || 'active',
    niche: inf.niche, followers_count: inf.followers_count,
    is_active: inf.is_active ?? true, notes: inf.notes,
    total_orders, total_revenue: round2(total_revenue), avg_ticket: round2(avg_ticket),
    total_cost: round2(total_cost), roas,
    sequences, renewals, prev_orders, prev_revenue,
    utm_source: inf.utm_source || null, utm_url: inf.utm_url || null,
    utm_medium: inf.utm_medium || null, utm_campaign: inf.utm_campaign || null,
    utm_full_url: inf.utm_full_url || null,
  }
}

export function daysBetween(from: string, to: string): number {
  const a = new Date(from + 'T12:00:00-03:00')
  const b = new Date(to + 'T12:00:00-03:00')
  return Math.round((b.getTime() - a.getTime()) / 86400000)
}
