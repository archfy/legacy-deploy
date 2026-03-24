// ═══════════════════════════════════════════════════════════════════════
// __tests__/integration/influencers-stateful-flow.test.ts
// End-to-end stateful flow: create influencer → track orders →
// compute performance → rank → attribute → assert results.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { groupOrdersByCoupon, computeInfluencerPerformance, type CouponOrder } from '@/lib/influencers/performance'
import { filterByTier, computeTierStats } from '@/lib/influencers/tiers'
import { rankInfluencers } from '@/lib/influencers/ranking'
import { mapAttributionToInfluencers } from '@/lib/influencers/attribution'
import type { Influencer, InfluencerSequence } from '@/lib/types/app-database'

// ── Test fixtures ────────────────────────────────────────────────────

function makeInfluencer(overrides: Partial<Influencer>): Influencer {
  return {
    id: 'inf-1', workspace_id: 'ws-1', name: 'Maria Silva', instagram: '@mariasilva',
    coupon_code: 'MARIA10', fee_type: 'fixed', monthly_fee: 1500, commission_pct: 0,
    start_date: '2026-01-01', end_date: null, notes: null, is_active: true,
    tier: 'micro', contract_status: 'active', followers_count: 25000, niche: 'Beleza',
    utm_source: 'inf_maria', utm_url: null, utm_medium: 'influencer', utm_campaign: 'lancamento_q1',
    utm_full_url: null, category: null, total_sequences: 3, created_at: '', updated_at: '',
    ...overrides,
  } as Influencer
}

function makeOrders(code: string, items: { revenue: number; date: string }[]): CouponOrder[] {
  return items.map((item, i) => ({
    coupon_code: code, revenue: item.revenue, order_id: `ord-${code}-${i}`,
    date: item.date, status: 'paid',
  }))
}

function makeSequence(infId: string, num: number, status: 'pending' | 'published' | 'delayed', cost: number): InfluencerSequence {
  return {
    id: `seq-${infId}-${num}`, influencer_id: infId, workspace_id: 'ws-1',
    sequence_number: num, scheduled_date: `2026-03-${String(num * 10).padStart(2, '0')}`,
    content_type: 'reels', description: `Seq ${num}`, status,
    published_at: status === 'published' ? `2026-03-${String(num * 10).padStart(2, '0')}` : null,
    cost, created_at: '', updated_at: '',
  } as InfluencerSequence
}

// ── The full lifecycle test ──────────────────────────────────────────

describe('Influencer Ops — stateful lifecycle flow', () => {

  // Step 1: Create influencers (simulate)
  const maria = makeInfluencer({ id: 'inf-maria', name: 'Maria Silva', coupon_code: 'MARIA10', tier: 'micro', monthly_fee: 1500, fee_type: 'fixed', utm_source: 'inf_maria', followers_count: 25000 })
  const joao = makeInfluencer({ id: 'inf-joao', name: 'João Santos', coupon_code: 'JOAO20', tier: 'macro', monthly_fee: 5000, fee_type: 'fixed', utm_source: 'inf_joao', followers_count: 500000 })
  const ana = makeInfluencer({ id: 'inf-ana', name: 'Ana Costa', coupon_code: 'ANA15', tier: 'micro', monthly_fee: 0, fee_type: 'commission', commission_pct: 12, utm_source: 'inf_ana', followers_count: 15000, is_active: false })

  // Step 2: Track orders
  const allOrders = [
    ...makeOrders('MARIA10', [
      { revenue: 350, date: '2026-03-05' }, { revenue: 420, date: '2026-03-08' },
      { revenue: 280, date: '2026-03-12' }, { revenue: 510, date: '2026-03-18' },
      { revenue: 190, date: '2026-03-22' },
    ]),
    ...makeOrders('JOAO20', [
      { revenue: 1200, date: '2026-03-03' }, { revenue: 980, date: '2026-03-10' },
      { revenue: 1500, date: '2026-03-15' }, { revenue: 850, date: '2026-03-20' },
    ]),
    ...makeOrders('ANA15', [
      { revenue: 200, date: '2026-03-07' }, { revenue: 150, date: '2026-03-14' },
    ]),
  ]
  const prevOrders = [
    ...makeOrders('MARIA10', [{ revenue: 300, date: '2026-02-10' }, { revenue: 250, date: '2026-02-20' }]),
    ...makeOrders('JOAO20', [{ revenue: 2000, date: '2026-02-15' }]),
  ]

  // Step 3: Create sequences
  const mariaSeqs = [makeSequence('inf-maria', 1, 'published', 500), makeSequence('inf-maria', 2, 'published', 500), makeSequence('inf-maria', 3, 'pending', 500)]
  const joaoSeqs = [makeSequence('inf-joao', 1, 'published', 2500), makeSequence('inf-joao', 2, 'delayed', 2500)]

  const currentOrders = groupOrdersByCoupon(allOrders)
  const previousOrders = groupOrdersByCoupon(prevOrders)

  it('Step 1 — groupOrdersByCoupon groups correctly', () => {
    expect(currentOrders.get('MARIA10')).toHaveLength(5)
    expect(currentOrders.get('JOAO20')).toHaveLength(4)
    expect(currentOrders.get('ANA15')).toHaveLength(2)
  })

  // Step 4: Compute per-influencer performance
  const perfMaria = computeInfluencerPerformance(maria, mariaSeqs, [], currentOrders, previousOrders, '2026-03-01', '2026-03-31')
  const perfJoao = computeInfluencerPerformance(joao, joaoSeqs, [], currentOrders, previousOrders, '2026-03-01', '2026-03-31')
  const perfAna = computeInfluencerPerformance(ana, [], [], currentOrders, null, '2026-03-01', '2026-03-31')

  it('Step 2 — Maria: 5 orders, R$1750 revenue, seq_cost=1500 (3 seqs in range), ROAS=1.2', () => {
    expect(perfMaria.total_orders).toBe(5)
    expect(perfMaria.total_revenue).toBe(1750)
    expect(perfMaria.total_cost).toBe(1500) // all 3 sequences in date range (published + pending)
    expect(perfMaria.roas).toBeCloseTo(1.2, 1) // round(1750/1500 * 10)/10
    expect(perfMaria.avg_ticket).toBeCloseTo(350)
  })

  it('Step 3 — João: 4 orders, R$4530 revenue, seq_cost=5000 (published + delayed both in range)', () => {
    expect(perfJoao.total_orders).toBe(4)
    expect(perfJoao.total_revenue).toBe(4530)
    expect(perfJoao.total_cost).toBe(5000) // published(2500) + delayed(2500 via scheduled_date)
    expect(perfJoao.roas).toBeCloseTo(0.9, 1) // round(4530/5000 * 10)/10
  })

  it('Step 4 — Ana: commission fee_type, cost = 12% of R$350 = R$42', () => {
    expect(perfAna.total_orders).toBe(2)
    expect(perfAna.total_revenue).toBe(350)
    expect(perfAna.total_cost).toBeCloseTo(42) // 12% of 350
    expect(perfAna.is_active).toBe(false)
  })

  it('Step 5 — Previous period comparison works', () => {
    expect(perfMaria.prev_revenue).toBe(550) // 300+250
    expect(perfJoao.prev_revenue).toBe(2000)
    expect(perfAna.prev_revenue).toBeUndefined() // null prev passed → no prev_revenue field
  })

  // Step 5: Tier filtering
  it('Step 6 — filterByTier separates macro vs micro', () => {
    const all = [perfMaria, perfJoao, perfAna]
    const micros = filterByTier(all, 'micro')
    const macros = filterByTier(all, 'macro')
    expect(micros).toHaveLength(2) // Maria + Ana
    expect(macros).toHaveLength(1) // João
    expect(macros[0].name).toBe('João Santos')
  })

  // Step 6: Tier stats
  it('Step 7 — computeTierStats aggregates correctly', () => {
    const all = [perfMaria, perfJoao, perfAna]
    const microStats = computeTierStats(filterByTier(all, 'micro'))
    expect(microStats.count).toBe(2)
    expect(microStats.revenue).toBe(2100) // 1750+350
    const macroStats = computeTierStats(filterByTier(all, 'macro'))
    expect(macroStats.count).toBe(1)
    expect(macroStats.revenue).toBe(4530)
  })

  // Step 7: Ranking (active only)
  it('Step 8 — rankInfluencers excludes inactive, sorts by ROAS desc', () => {
    const ranked = rankInfluencers([perfMaria, perfJoao, perfAna])
    expect(ranked).toHaveLength(2) // Ana excluded (inactive)
    expect(ranked[0].name).toBe('João Santos') // higher ROAS
    expect(ranked[1].name).toBe('Maria Silva')
  })

  // Step 8: GA4 Attribution
  it('Step 9 — mapAttributionToInfluencers maps sessions and conversion rate', () => {
    const sourceMap = new Map([
      ['inf_maria', { sessions: 800, conversions: 5 }],
      ['inf_joao', { sessions: 3000, conversions: 4 }],
      ['inf_ana', { sessions: 200, conversions: 2 }],
    ])
    const attr = mapAttributionToInfluencers(
      [
        { id: 'inf-maria', name: 'Maria', utm_source: 'inf_maria', coupon_code: 'MARIA10' },
        { id: 'inf-joao', name: 'João', utm_source: 'inf_joao', coupon_code: 'JOAO20' },
        { id: 'inf-ana', name: 'Ana', utm_source: 'inf_ana', coupon_code: 'ANA15' },
      ],
      sourceMap,
    )
    expect(attr).toHaveLength(3)
    expect(attr[0].sessions).toBe(800)
    expect(attr[0].conversion_rate).toBeCloseTo(0.63) // round(5/800*10000)/100 = 63/100
    expect(attr[1].sessions).toBe(3000)
    expect(attr[1].conversion_rate).toBeCloseTo(0.13) // round(4/3000*10000)/100 = 13/100
    expect(attr[2].sessions).toBe(200)
    expect(attr[2].conversion_rate).toBe(1) // round(2/200*10000)/100 = 100/100
  })

  // Step 9: Full lifecycle assertion
  it('Step 10 — full lifecycle integrity check', () => {
    const all = [perfMaria, perfJoao, perfAna]

    // Total revenue across all influencers
    const totalRevenue = all.reduce((s, p) => s + p.total_revenue, 0)
    expect(totalRevenue).toBe(6630) // 1750+4530+350

    // Ranked active count
    const ranked = rankInfluencers(all)
    expect(ranked).toHaveLength(2)

    // Tier split
    expect(filterByTier(all, 'macro').length + filterByTier(all, 'micro').length).toBe(all.length)

    // Every active influencer has defined ROAS
    for (const r of ranked) {
      expect(r.roas).not.toBeNull()
      expect(r.total_orders).toBeGreaterThan(0)
    }

    // Prev comparison exists where supplied
    expect(perfMaria.prev_revenue).toBeGreaterThan(0)
    expect(perfJoao.prev_revenue).toBeGreaterThan(0)
  })
})
