import { describe, it, expect } from 'vitest'
import { groupOrdersByCoupon, computeInfluencerPerformance } from '@/lib/influencers/performance'
import { filterByTier, computeTierStats } from '@/lib/influencers/tiers'
import { rankInfluencers } from '@/lib/influencers/ranking'
import { mapAttributionToInfluencers } from '@/lib/influencers/attribution'
import type { Influencer } from '@/lib/types/app-database'

describe('Influencers ops flow (GAP 3)', () => {
  it('full flow: group orders → compute → tier → rank → attribute', () => {
    // 1. Group orders
    const orders = [
      { coupon_code: 'MARIA10', revenue: 500, order_id: 'o1', date: '2026-03-15', status: 'paid' },
      { coupon_code: 'MARIA10', revenue: 300, order_id: 'o2', date: '2026-03-16', status: 'paid' },
      { coupon_code: 'JOAO20', revenue: 1000, order_id: 'o3', date: '2026-03-15', status: 'paid' },
    ]
    const grouped = groupOrdersByCoupon(orders)
    expect(grouped.get('MARIA10')).toHaveLength(2)

    // 2. Compute per-influencer
    const infMaria = { id: 'i1', workspace_id: 'ws', name: 'Maria', instagram: '@maria', coupon_code: 'MARIA10', fee_type: 'fixed', monthly_fee: 0, commission_pct: 0, start_date: null, end_date: null, notes: null, is_active: true, tier: 'micro', contract_status: 'active', followers_count: 5000, niche: 'Beleza', utm_source: 'inf_maria', utm_url: null, utm_medium: 'influencer', utm_campaign: null, utm_full_url: null, category: null, total_sequences: 3, created_at: '', updated_at: '' } as Influencer
    const infJoao = { ...infMaria, id: 'i2', name: 'Joao', coupon_code: 'JOAO20', tier: 'macro', utm_source: 'inf_joao' } as Influencer

    const perfMaria = computeInfluencerPerformance(infMaria, [], [], grouped, null, '2026-03-01', '2026-03-31')
    const perfJoao = computeInfluencerPerformance(infJoao, [], [], grouped, null, '2026-03-01', '2026-03-31')
    expect(perfMaria.total_revenue).toBe(800)
    expect(perfJoao.total_revenue).toBe(1000)

    // 3. Filter by tier
    const all = [perfMaria, perfJoao]
    const micros = filterByTier(all, 'micro')
    expect(micros).toHaveLength(1)
    expect(micros[0].name).toBe('Maria')

    // 4. Tier stats
    const stats = computeTierStats(all)
    expect(stats.revenue).toBe(1800)

    // 5. Rank
    const ranked = rankInfluencers(all)
    expect(ranked[0].name).toBe('Joao') // higher revenue

    // 6. Attribution
    const sourceMap = new Map([['inf_maria', { sessions: 200, conversions: 10 }], ['inf_joao', { sessions: 500, conversions: 30 }]])
    const attr = mapAttributionToInfluencers([{ id: 'i1', name: 'Maria', utm_source: 'inf_maria', coupon_code: 'MARIA10' }, { id: 'i2', name: 'Joao', utm_source: 'inf_joao', coupon_code: 'JOAO20' }], sourceMap)
    expect(attr[0].sessions).toBe(200)
    expect(attr[1].conversion_rate).toBe(6) // 30/500*100
  })
})
