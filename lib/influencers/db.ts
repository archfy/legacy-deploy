// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/db.ts
// Data access for Influencers Ops subdomain.
// Consolidates queries previously in performance route and CRUD route.
// ═══════════════════════════════════════════════════════════════════════

import { createAdminClient } from '@/lib/supabase/admin'
import type { Influencer, InfluencerSequence, InfluencerRenewal } from '@/lib/types/app-database'
import { toBrazilDate } from '@/lib/date-utils'
import { fetchCouponOrders } from './orders'
import { groupOrdersByCoupon, computeInfluencerPerformance, daysBetween, type CouponOrder, type InfluencerPerformance } from './performance'

const INFLUENCER_SELECT = 'id, workspace_id, name, instagram, coupon_code, fee_type, monthly_fee, commission_pct, start_date, end_date, notes, is_active, tier, contract_status, followers_count, niche, utm_url, utm_source, utm_medium, utm_campaign, utm_full_url'
const SEQ_SELECT = 'id, influencer_id, sequence_number, scheduled_date, content_type, description, status, published_at, cost'
const REN_SELECT = 'id, influencer_id, renewal_number, start_date, end_date, fee_type, monthly_fee, commission_pct, notes, is_current'

/**
 * Full performance computation for all influencers in a workspace.
 * This is the heavy query previously inline in the performance route.
 */
export async function computeAllPerformance(opts: {
  workspaceId: string
  dateFrom: string
  dateTo: string
  includeInactive?: boolean
  compare?: boolean
}): Promise<InfluencerPerformance[]> {
  const { workspaceId, dateFrom, dateTo, includeInactive, compare } = opts

  // 1. Fetch influencers
  let query = createAdminClient().from('influencers').select(INFLUENCER_SELECT).eq('workspace_id', workspaceId)
  if (!includeInactive) query = query.eq('is_active', true)
  const { data: influencers, error } = await query
  if (error) throw new Error(error.message)
  if (!influencers || influencers.length === 0) return []

  const typed = influencers as Influencer[]
  const ids = typed.map(i => i.id)

  // 2. Sequences & Renewals
  const [{ data: allSeq }, { data: allRen }] = await Promise.all([
    createAdminClient().from('influencer_sequences').select(SEQ_SELECT).in('influencer_id', ids).order('sequence_number'),
    createAdminClient().from('influencer_renewals').select(REN_SELECT).in('influencer_id', ids).order('renewal_number'),
  ])

  const seqByInf = new Map<string, InfluencerSequence[]>()
  for (const s of (allSeq ?? []) as InfluencerSequence[]) {
    if (!seqByInf.has(s.influencer_id)) seqByInf.set(s.influencer_id, [])
    seqByInf.get(s.influencer_id)!.push(s)
  }
  const renByInf = new Map<string, InfluencerRenewal[]>()
  for (const r of (allRen ?? []) as InfluencerRenewal[]) {
    if (!renByInf.has(r.influencer_id)) renByInf.set(r.influencer_id, [])
    renByInf.get(r.influencer_id)!.push(r)
  }

  // 3. Current period orders
  const allOrders = await fetchCouponOrders(workspaceId, dateFrom, dateTo)
  const ordersByCoupon = groupOrdersByCoupon(allOrders)

  // 4. Previous period orders (for trend)
  let prevOrdersByCoupon: Map<string, CouponOrder[]> | null = null
  if (compare) {
    const periodDays = daysBetween(dateFrom, dateTo) + 1
    const prevToDate = new Date(dateFrom + 'T12:00:00-03:00')
    prevToDate.setDate(prevToDate.getDate() - 1)
    const prevFromDate = new Date(prevToDate)
    prevFromDate.setDate(prevFromDate.getDate() - periodDays + 1)
    try {
      const prevOrders = await fetchCouponOrders(workspaceId, toBrazilDate(prevFromDate), toBrazilDate(prevToDate))
      prevOrdersByCoupon = groupOrdersByCoupon(prevOrders)
    } catch { /* ignore compare errors */ }
  }

  // 5. Compute per influencer
  const results = typed.map(inf =>
    computeInfluencerPerformance(
      inf,
      seqByInf.get(inf.id) || [],
      renByInf.get(inf.id) || [],
      ordersByCoupon,
      prevOrdersByCoupon,
      dateFrom,
      dateTo,
    ),
  )

  results.sort((a, b) => b.total_revenue - a.total_revenue)
  return results
}
