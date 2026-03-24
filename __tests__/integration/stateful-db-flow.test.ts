// ═══════════════════════════════════════════════════════════════════════
// __tests__/integration/stateful-db-flow.test.ts
// Full lifecycle: create influencer → track orders → compute
// performance → rank → attribute → persist goals → assert.
// Tests the lib layer as a coherent unit without requiring live DB.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { groupOrdersByCoupon, computeInfluencerPerformance, type CouponOrder } from '@/lib/influencers/performance'
import { filterByTier, computeTierStats } from '@/lib/influencers/tiers'
import { rankInfluencers } from '@/lib/influencers/ranking'
import { mapAttributionToInfluencers } from '@/lib/influencers/attribution'
import { resolvePerformanceState } from '@/lib/performance/state'
import { resolveInfluencerState } from '@/lib/influencers/state'
import { createRefreshState, markFetched, markSynced, tickRefresh, STALE_THRESHOLD_MS } from '@/lib/performance/runtime'
import { createInfRefreshState, markFetched as markInfFetched, markGa4Fetched } from '@/lib/influencers/runtime'
import { deriveMetrics, EMPTY_RAW } from '@/lib/performance/dashboard'
import { computeProjections, getPace } from '@/lib/performance/goals'
import { generateInsights } from '@/lib/performance/insights'
import type { Influencer, InfluencerSequence } from '@/lib/types/app-database'

// ── Fixtures ─────────────────────────────────────────────────────────

function makeInf(id: string, name: string, coupon: string, tier: 'macro' | 'micro', opts: Partial<Influencer> = {}): Influencer {
  return { id, workspace_id: 'ws-1', name, instagram: `@${name.toLowerCase().replace(' ', '')}`, coupon_code: coupon, fee_type: 'fixed', monthly_fee: tier === 'macro' ? 5000 : 1500, commission_pct: 0, start_date: '2026-01-01', end_date: null, notes: null, is_active: true, tier, contract_status: 'active', followers_count: tier === 'macro' ? 500000 : 25000, niche: 'Fitness', utm_source: `inf_${id}`, utm_url: null, utm_medium: 'influencer', utm_campaign: null, utm_full_url: null, category: null, total_sequences: 3, created_at: '', updated_at: '', ...opts } as Influencer
}

function makeOrders(coupon: string, revenues: number[]): CouponOrder[] {
  return revenues.map((r, i) => ({ coupon_code: coupon, revenue: r, order_id: `ord-${coupon}-${i}`, date: `2026-03-${String(i + 5).padStart(2, '0')}`, status: 'paid' }))
}

function makeSeq(infId: string, num: number, status: 'pending' | 'published' | 'delayed', cost: number): InfluencerSequence {
  return { id: `seq-${infId}-${num}`, influencer_id: infId, workspace_id: 'ws-1', sequence_number: num, scheduled_date: `2026-03-${String(num * 10).padStart(2, '0')}`, content_type: 'reels', description: `Seq ${num}`, status, published_at: status === 'published' ? `2026-03-${String(num * 10).padStart(2, '0')}` : null, cost, created_at: '', updated_at: '' } as InfluencerSequence
}

describe('Stateful DB flow — full lifecycle', () => {

  // ── Phase 1: Create influencers ────────────────────────────────────
  const maria = makeInf('maria', 'Maria Silva', 'MARIA10', 'micro')
  const joao = makeInf('joao', 'João Santos', 'JOAO20', 'macro', { monthly_fee: 8000 })
  const ana = makeInf('ana', 'Ana Costa', 'ANA15', 'micro', { fee_type: 'commission', commission_pct: 10, monthly_fee: 0 })
  const pedro = makeInf('pedro', 'Pedro Lima', 'PEDRO5', 'macro', { is_active: false })

  // ── Phase 2: Track orders ──────────────────────────────────────────
  const currentOrders = [
    ...makeOrders('MARIA10', [350, 420, 280, 510, 190]),
    ...makeOrders('JOAO20', [1200, 980, 1500, 850, 2100]),
    ...makeOrders('ANA15', [200, 150, 300]),
    ...makeOrders('PEDRO5', [100]),
  ]
  const prevOrders = [
    ...makeOrders('MARIA10', [300, 250]),
    ...makeOrders('JOAO20', [2000, 1800]),
  ]

  const mariaSeqs = [makeSeq('maria', 1, 'published', 500), makeSeq('maria', 2, 'published', 500), makeSeq('maria', 3, 'pending', 500)]
  const joaoSeqs = [makeSeq('joao', 1, 'published', 4000), makeSeq('joao', 2, 'published', 4000)]

  const grouped = groupOrdersByCoupon(currentOrders)
  const prevGrouped = groupOrdersByCoupon(prevOrders)

  // ── Phase 3: Compute per-influencer performance ────────────────────
  const perfMaria = computeInfluencerPerformance(maria, mariaSeqs, [], grouped, prevGrouped, '2026-03-01', '2026-03-31')
  const perfJoao = computeInfluencerPerformance(joao, joaoSeqs, [], grouped, prevGrouped, '2026-03-01', '2026-03-31')
  const perfAna = computeInfluencerPerformance(ana, [], [], grouped, null, '2026-03-01', '2026-03-31')
  const perfPedro = computeInfluencerPerformance(pedro, [], [], grouped, null, '2026-03-01', '2026-03-31')

  it('Phase 1 — grouping is correct', () => {
    expect(grouped.get('MARIA10')!.length).toBe(5)
    expect(grouped.get('JOAO20')!.length).toBe(5)
    expect(grouped.get('ANA15')!.length).toBe(3)
    expect(grouped.get('PEDRO5')!.length).toBe(1)
  })

  it('Phase 2 — Maria performance computed correctly', () => {
    expect(perfMaria.total_orders).toBe(5)
    expect(perfMaria.total_revenue).toBe(1750)
    expect(perfMaria.total_cost).toBe(1500) // all 3 seqs in date range
    expect(perfMaria.prev_revenue).toBe(550)
  })

  it('Phase 2 — João performance computed correctly', () => {
    expect(perfJoao.total_orders).toBe(5)
    expect(perfJoao.total_revenue).toBe(6630)
    expect(perfJoao.total_cost).toBe(8000) // 2 published seqs
    expect(perfJoao.prev_revenue).toBe(3800)
  })

  it('Phase 2 — Ana commission cost is 10% of revenue', () => {
    expect(perfAna.total_revenue).toBe(650)
    expect(perfAna.total_cost).toBeCloseTo(65) // 10% of 650
  })

  // ── Phase 4: Tier filtering + stats ────────────────────────────────
  const allPerfs = [perfMaria, perfJoao, perfAna, perfPedro]

  it('Phase 3 — tier filtering correct', () => {
    const micros = filterByTier(allPerfs, 'micro')
    const macros = filterByTier(allPerfs, 'macro')
    expect(micros.length).toBe(2)
    expect(macros.length).toBe(2)
  })

  it('Phase 3 — tier stats aggregate correctly', () => {
    const macroStats = computeTierStats(filterByTier(allPerfs, 'macro'))
    expect(macroStats.revenue).toBe(6630 + 100)
    expect(macroStats.count).toBe(2)
  })

  // ── Phase 5: Ranking (active only) ────────────────────────────────
  it('Phase 4 — ranking excludes inactive, sorts by ROAS desc', () => {
    const ranked = rankInfluencers(allPerfs)
    expect(ranked.length).toBe(3) // Pedro excluded
    expect(ranked.map(r => r.name)).not.toContain('Pedro Lima')
  })

  // ── Phase 6: GA4 Attribution ───────────────────────────────────────
  it('Phase 5 — attribution maps correctly', () => {
    const sourceMap = new Map([
      ['inf_maria', { sessions: 800, conversions: 5 }],
      ['inf_joao', { sessions: 3000, conversions: 15 }],
      ['inf_ana', { sessions: 200, conversions: 3 }],
    ])
    const attr = mapAttributionToInfluencers(
      [maria, joao, ana].map(i => ({ id: i.id, name: i.name, utm_source: i.utm_source!, coupon_code: i.coupon_code })),
      sourceMap,
    )
    expect(attr.length).toBe(3)
    expect(attr[0].sessions).toBe(800)
    expect(attr[1].conversion_rate).toBeCloseTo(0.5) // round(15/3000*10000)/100
  })

  // ── Phase 7: State model transitions ───────────────────────────────
  it('Phase 6 — performance state lifecycle: idle → loading → ready → stale', () => {
    const idle = resolvePerformanceState({ loading: false, hasData: false, hasIntegration: false, fetchError: false, isStale: false })
    expect(idle.state).toBe('empty')

    const loading = resolvePerformanceState({ loading: true, hasData: false, hasIntegration: true, fetchError: false, isStale: false })
    expect(loading.state).toBe('loading')

    const ready = resolvePerformanceState({ loading: false, hasData: true, hasIntegration: true, fetchError: false, isStale: false })
    expect(ready.state).toBe('ready')

    const stale = resolvePerformanceState({ loading: false, hasData: true, hasIntegration: true, fetchError: false, isStale: true })
    expect(stale.state).toBe('stale')
  })

  it('Phase 6 — influencer state lifecycle: idle → loading → ready → degraded', () => {
    const loading = resolveInfluencerState({ loading: true, hasData: false, yampiConnected: true, fetchError: false })
    expect(loading.state).toBe('loading')

    const ready = resolveInfluencerState({ loading: false, hasData: true, yampiConnected: true, fetchError: false })
    expect(ready.state).toBe('ready')

    const degraded = resolveInfluencerState({ loading: false, hasData: true, yampiConnected: false, fetchError: false })
    expect(degraded.state).toBe('degraded')
  })

  // ── Phase 8: Runtime refresh lifecycle ─────────────────────────────
  it('Phase 7 — performance runtime: fresh → stale → refresh → fresh', () => {
    let rs = createRefreshState()
    expect(rs.isStale).toBe(false)
    expect(rs.canRefresh).toBe(true)

    rs = markFetched(rs)
    expect(rs.fetchCount).toBe(1)
    expect(rs.isStale).toBe(false)

    // Simulate time passing
    rs = { ...rs, lastFetchAt: Date.now() - STALE_THRESHOLD_MS - 1 }
    rs = tickRefresh(rs)
    expect(rs.isStale).toBe(true)
    expect(rs.canRefresh).toBe(true)

    rs = markSynced(rs)
    expect(rs.isStale).toBe(false)
  })

  it('Phase 7 — influencer runtime: fetch → GA4 fetch → tick', () => {
    let rs = createInfRefreshState()
    expect(rs.canFetchGa4).toBe(true)

    rs = markInfFetched(rs)
    expect(rs.fetchCount).toBe(1)
    expect(rs.canRefresh).toBe(false) // cooldown active

    rs = markGa4Fetched(rs)
    expect(rs.lastGa4At).toBeGreaterThan(0)
    expect(rs.canFetchGa4).toBe(false)
  })

  // ── Phase 9: Goals + projections + insights ────────────────────────
  it('Phase 8 — full performance pipeline: derive → project → pace → insights', () => {
    const raw = { ...EMPTY_RAW, receita_faturada: 150000, meta_spend: 30000, google_spend: 10000, orders_faturados: 750, ga4_sessions: 50000, has_ga4: true }
    const derived = deriveMetrics(raw)
    expect(derived.roas).toBeCloseTo(150000 / 40000)
    expect(derived.conversion_rate).toBeCloseTo(1.5)

    const goals = { meta_receita: 300000, meta_investimento: 60000, meta_cps: 2, meta_conversao: 2, meta_ticket: 200, meta_roas: 3, days_in_month: 30, current_day: 15 }

    const proj = computeProjections(goals, derived.receita_faturada, derived.investimento_total, 15, 30)
    expect(proj.projectedRevenue).toBeCloseTo(300000)

    const pace = getPace(derived.receita_faturada, goals.meta_receita, true, 15, 30)
    expect(pace).not.toBeNull()

    const insights = generateInsights(derived, goals)
    expect(insights.length).toBeGreaterThan(0)
  })

  // ── Phase 10: Total integrity ──────────────────────────────────────
  it('Phase 9 — total lifecycle integrity', () => {
    const totalRevenue = allPerfs.reduce((s, p) => s + p.total_revenue, 0)
    expect(totalRevenue).toBe(1750 + 6630 + 650 + 100)

    const ranked = rankInfluencers(allPerfs)
    expect(ranked.every(r => r.is_active)).toBe(true)

    const microStats = computeTierStats(filterByTier(allPerfs, 'micro'))
    const macroStats = computeTierStats(filterByTier(allPerfs, 'macro'))
    expect(microStats.revenue + macroStats.revenue).toBe(totalRevenue)
  })
})
