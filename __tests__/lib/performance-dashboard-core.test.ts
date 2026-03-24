// ═══════════════════════════════════════════════════════════════════════
// __tests__/lib/performance-dashboard-core.test.ts
// Tests for lib/performance/dashboard.ts, goals.ts, insights.ts, periods.ts
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { deriveMetrics, EMPTY_RAW, type RawMetrics } from '@/lib/performance/dashboard'
import { getPace, getPaceInverted, computeProjections, type Goals } from '@/lib/performance/goals'
import { generateInsights } from '@/lib/performance/insights'
import { resolvePeriod, resolveComparison, filterByPeriod } from '@/lib/performance/periods'
import { fmtCurrency, fmtCompact, n, round2 } from '@/lib/performance/format'

describe('deriveMetrics', () => {
  it('returns zeros from EMPTY_RAW', () => {
    const m = deriveMetrics(EMPTY_RAW)
    expect(m.receita_faturada).toBe(0)
    expect(m.roas).toBe(0)
    expect(m.conversion_rate).toBe(0)
  })

  it('computes ROAS correctly', () => {
    const raw: RawMetrics = { ...EMPTY_RAW, receita_faturada: 10000, meta_spend: 2000, google_spend: 1000 }
    const m = deriveMetrics(raw)
    expect(m.investimento_total).toBe(3000)
    expect(m.roas).toBeCloseTo(10000 / 3000)
  })

  it('computes conversion rate from GA4 sessions', () => {
    const raw: RawMetrics = { ...EMPTY_RAW, orders_faturados: 50, ga4_sessions: 5000, has_ga4: true }
    const m = deriveMetrics(raw)
    expect(m.conversion_rate).toBeCloseTo(1)
    expect(m.has_ga4).toBe(true)
  })

  it('falls back to shopify sessions when no GA4', () => {
    const raw: RawMetrics = { ...EMPTY_RAW, orders_faturados: 10, shopify_sessions: 1000, has_ga4: false }
    const m = deriveMetrics(raw)
    expect(m.total_sessions).toBe(1000)
    expect(m.conversion_rate).toBeCloseTo(1)
  })
})

describe('getPace', () => {
  it('returns green when above goal', () => {
    const p = getPace(200, 150, true, 10, 30)
    expect(p).not.toBeNull()
    expect(p!.color).toBe('text-green-400')
  })

  it('returns red when far below goal', () => {
    const p = getPace(50, 300, true, 10, 30)
    expect(p).not.toBeNull()
    expect(p!.color).toBe('text-red-400')
  })

  it('returns null when goal is 0', () => {
    expect(getPace(100, 0, false, 10, 30)).toBeNull()
  })
})

describe('getPaceInverted', () => {
  it('returns green when below goal (cost)', () => {
    const p = getPaceInverted(80, 100)
    expect(p).not.toBeNull()
    expect(p!.color).toBe('text-green-400')
  })

  it('returns red when way above goal', () => {
    const p = getPaceInverted(250, 100)
    expect(p).not.toBeNull()
    expect(p!.color).toBe('text-red-400')
  })
})

describe('computeProjections', () => {
  it('projects revenue and investment', () => {
    const goals: Goals = { meta_receita: 300000, meta_investimento: 30000, meta_cps: 5, meta_conversao: 2, meta_ticket: 200, meta_roas: 3, days_in_month: 30, current_day: 15 }
    const proj = computeProjections(goals, 150000, 15000, 15, 30)
    expect(proj.projectedRevenue).toBeCloseTo(300000)
    expect(proj.projectedInvestment).toBeCloseTo(30000)
    expect(proj.dailyRevenueTarget).toBeCloseTo(10000)
  })

  it('handles null goals', () => {
    const proj = computeProjections(null, 100, 50, 10, 30)
    expect(proj.dailyRevenueTarget).toBe(0)
  })
})

describe('generateInsights', () => {
  it('returns empty when no goals', () => {
    const m = deriveMetrics(EMPTY_RAW)
    expect(generateInsights(m, null)).toHaveLength(0)
  })

  it('returns ROAS warning when below target', () => {
    const raw: RawMetrics = { ...EMPTY_RAW, receita_faturada: 5000, meta_spend: 5000 }
    const m = deriveMetrics(raw)
    const goals: Goals = { meta_receita: 100000, meta_investimento: 30000, meta_cps: 5, meta_conversao: 2, meta_ticket: 200, meta_roas: 3, days_in_month: 30, current_day: 15 }
    const ins = generateInsights(m, goals)
    expect(ins.length).toBeGreaterThan(0)
    expect(ins[0].type).toBe('warning')
  })

  it('returns success when all on track', () => {
    const raw: RawMetrics = { ...EMPTY_RAW, receita_faturada: 300000, meta_spend: 20000, orders_faturados: 1500, ga4_sessions: 50000, has_ga4: true }
    const m = deriveMetrics(raw)
    const goals: Goals = { meta_receita: 100000, meta_investimento: 30000, meta_cps: 5, meta_conversao: 2, meta_ticket: 100, meta_roas: 2, days_in_month: 30, current_day: 15 }
    const ins = generateInsights(m, goals)
    expect(ins.some(i => i.type === 'success')).toBe(true)
  })
})

describe('resolvePeriod', () => {
  it('resolves mes_atual', () => {
    const r = resolvePeriod('mes_atual')
    expect(r.date_from).toMatch(/-01$/)
    expect(r.date_to).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('resolves custom', () => {
    const r = resolvePeriod('custom', '2026-01-01', '2026-01-31')
    expect(r.date_from).toBe('2026-01-01')
    expect(r.date_to).toBe('2026-01-31')
  })

  it('resolves 7d', () => {
    const r = resolvePeriod('7d')
    const diff = (new Date(r.date_to).getTime() - new Date(r.date_from).getTime()) / 86400000
    expect(diff).toBeGreaterThanOrEqual(6)
    expect(diff).toBeLessThanOrEqual(8)
  })
})

describe('resolveComparison', () => {
  it('returns previous period of equal length', () => {
    const range = { date_from: '2026-03-01', date_to: '2026-03-07' }
    const comp = resolveComparison('7d', range)
    expect(comp.date_to < range.date_from).toBe(true)
  })
})

describe('filterByPeriod', () => {
  it('filters by custom range', () => {
    const data = [{ date: '2026-01-01' }, { date: '2026-01-15' }, { date: '2026-02-01' }]
    const result = filterByPeriod(data, 'custom', '2026-01-01', '2026-01-31')
    expect(result).toHaveLength(2)
  })
})

describe('format helpers', () => {
  it('fmtCurrency formats BRL', () => {
    expect(fmtCurrency(1234.5)).toContain('1.234')
  })
  it('fmtCompact handles millions', () => {
    expect(fmtCompact(1500000)).toBe('1.5M')
  })
  it('n coerces to number', () => {
    expect(n('42')).toBe(42)
    expect(n(null)).toBe(0)
  })
  it('round2 rounds to 2 decimal places', () => {
    expect(round2(1.456)).toBeCloseTo(1.46)
  })
})
