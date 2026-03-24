// ═══════════════════════════════════════════════════════════════════════
// __tests__/lib/influencer-performance-core.test.ts
// Tests for lib/influencers/performance.ts, tiers.ts, ranking.ts
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { groupOrdersByCoupon, computeInfluencerPerformance, daysBetween, type CouponOrder } from '@/lib/influencers/performance'
import { filterByTier } from '@/lib/influencers/tiers'
import { rankInfluencers } from '@/lib/influencers/ranking'
import type { Influencer, InfluencerSequence } from '@/lib/types/app-database'

const makeOrder = (code: string, revenue: number): CouponOrder => ({
  coupon_code: code, revenue, order_id: `ord-${Math.random()}`, date: '2026-03-15', status: 'paid',
})

const makeInfluencer = (overrides: Partial<Influencer> = {}): Influencer => ({
  id: 'inf-1', workspace_id: 'ws-1', name: 'Test Influencer', instagram: '@test',
  coupon_code: 'TEST10', fee_type: 'fixed', monthly_fee: 500, commission_pct: 0,
  start_date: '2026-01-01', end_date: null, notes: null, is_active: true,
  tier: 'micro', contract_status: 'active', followers_count: 10000, niche: 'Fitness',
  utm_source: 'test', utm_url: null, utm_medium: 'influencer', utm_campaign: null, utm_full_url: null,
  category: null, total_sequences: 3, created_at: '', updated_at: '',
  ...overrides,
} as Influencer)

describe('groupOrdersByCoupon', () => {
  it('groups by uppercase coupon code', () => {
    const orders = [makeOrder('test10', 100), makeOrder('TEST10', 200), makeOrder('other', 50)]
    const grouped = groupOrdersByCoupon(orders)
    expect(grouped.get('TEST10')).toHaveLength(2)
    expect(grouped.get('OTHER')).toHaveLength(1)
  })

  it('handles empty', () => {
    const grouped = groupOrdersByCoupon([])
    expect(grouped.size).toBe(0)
  })
})

describe('computeInfluencerPerformance', () => {
  it('computes revenue, orders, ROAS', () => {
    const inf = makeInfluencer()
    const orders = [makeOrder('TEST10', 1000), makeOrder('TEST10', 500)]
    const orderMap = groupOrdersByCoupon(orders)
    const seqs: InfluencerSequence[] = [{
      id: 's1', influencer_id: 'inf-1', workspace_id: 'ws-1', sequence_number: 1,
      scheduled_date: '2026-03-10', content_type: 'reels', description: '', status: 'published',
      published_at: '2026-03-10', cost: 500, created_at: '', updated_at: '',
    } as InfluencerSequence]

    const result = computeInfluencerPerformance(inf, seqs, [], orderMap, null, '2026-03-01', '2026-03-31')
    expect(result.total_orders).toBe(2)
    expect(result.total_revenue).toBe(1500)
    expect(result.total_cost).toBe(500) // seq_cost only (no commission for fixed)
    expect(result.roas).toBe(3) // 1500/500 = 3.0
  })

  it('computes commission cost for commission type', () => {
    const inf = makeInfluencer({ fee_type: 'commission', commission_pct: 10, monthly_fee: 0 })
    const orders = [makeOrder('TEST10', 1000)]
    const orderMap = groupOrdersByCoupon(orders)

    const result = computeInfluencerPerformance(inf, [], [], orderMap, null, '2026-03-01', '2026-03-31')
    expect(result.total_cost).toBe(100) // 10% of 1000
  })

  it('computes prev_revenue when compare provided', () => {
    const inf = makeInfluencer()
    const current = groupOrdersByCoupon([makeOrder('TEST10', 500)])
    const prev = groupOrdersByCoupon([makeOrder('TEST10', 300)])

    const result = computeInfluencerPerformance(inf, [], [], current, prev, '2026-03-01', '2026-03-31')
    expect(result.prev_revenue).toBe(300)
  })
})

describe('daysBetween', () => {
  it('calculates days correctly', () => {
    expect(daysBetween('2026-03-01', '2026-03-31')).toBe(30)
    expect(daysBetween('2026-03-01', '2026-03-01')).toBe(0)
  })
})

describe('filterByTier', () => {
  it('filters macro vs micro', () => {
    const items = [
      { tier: 'macro', name: 'A' },
      { tier: 'micro', name: 'B' },
      { tier: 'micro', name: 'C' },
    ]
    expect(filterByTier(items, 'macro')).toHaveLength(1)
    expect(filterByTier(items, 'micro')).toHaveLength(2)
  })
})

describe('rankInfluencers', () => {
  it('ranks by revenue desc with trend', () => {
    const items = [
      { ...computeInfluencerPerformance(makeInfluencer({ id: 'a' }), [], [], groupOrdersByCoupon([makeOrder('TEST10', 200)]), groupOrdersByCoupon([makeOrder('TEST10', 100)]), '2026-03-01', '2026-03-31') },
      { ...computeInfluencerPerformance(makeInfluencer({ id: 'b', coupon_code: 'CODE2' }), [], [], groupOrdersByCoupon([makeOrder('CODE2', 500)]), null, '2026-03-01', '2026-03-31') },
    ]
    const ranked = rankInfluencers(items)
    expect(ranked[0].total_revenue).toBe(500) // b first
    expect(ranked.length).toBe(2)
  })

  it('excludes inactive', () => {
    const items = [
      computeInfluencerPerformance(makeInfluencer({ is_active: false }), [], [], groupOrdersByCoupon([makeOrder('TEST10', 200)]), null, '2026-03-01', '2026-03-31'),
    ]
    expect(rankInfluencers(items)).toHaveLength(0)
  })
})
