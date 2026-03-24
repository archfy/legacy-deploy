import { describe, it, expect } from 'vitest'
import { deriveMetrics, EMPTY_RAW } from '@/lib/performance/dashboard'
import { computeProjections, getPace } from '@/lib/performance/goals'
import { generateInsights } from '@/lib/performance/insights'
import { resolvePeriod, resolveComparison } from '@/lib/performance/periods'

describe('Performance dashboard flow (GAP 3)', () => {
  it('full flow: resolve period → derive → project → insight', () => {
    // 1. Resolve period
    const range = resolvePeriod('mes_atual')
    expect(range.date_from).toMatch(/-01$/)
    const comp = resolveComparison('mes_atual', range)
    expect(comp.date_to < range.date_from).toBe(true)

    // 2. Derive metrics
    const raw = { ...EMPTY_RAW, receita_faturada: 100000, meta_spend: 20000, google_spend: 5000, orders_faturados: 500, ga4_sessions: 30000, has_ga4: true }
    const derived = deriveMetrics(raw)
    expect(derived.roas).toBeGreaterThan(0)
    expect(derived.conversion_rate).toBeGreaterThan(0)

    // 3. Project
    const goals = { meta_receita: 200000, meta_investimento: 50000, meta_cps: 2, meta_conversao: 2, meta_ticket: 200, meta_roas: 3, days_in_month: 30, current_day: 15 }
    const proj = computeProjections(goals, derived.receita_faturada, derived.investimento_total, 15, 30)
    expect(proj.projectedRevenue).toBeGreaterThan(0)

    // 4. Pace
    const pace = getPace(derived.receita_faturada, goals.meta_receita, true, 15, 30)
    expect(pace).not.toBeNull()

    // 5. Insights
    const insights = generateInsights(derived, goals)
    expect(insights.length).toBeGreaterThan(0)
  })
})
