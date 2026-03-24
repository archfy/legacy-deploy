import { describe, it, expect } from 'vitest'
import {
  n, toDateStr, getDateRange, getComparisonRange,
  deriveMetrics, generateInsights, fmtCurrency, fmtCompact,
  EMPTY_RAW, PERIODS,
} from '@/app/(student)/performance/performance-utils'

describe('n (number coercion)', () => {
  it('converts numbers', () => { expect(n(42)).toBe(42) })
  it('converts strings', () => { expect(n('100')).toBe(100) })
  it('returns 0 for null/undefined/NaN', () => {
    expect(n(null)).toBe(0)
    expect(n(undefined)).toBe(0)
    expect(n('abc')).toBe(0)
  })
})

describe('toDateStr', () => {
  it('formats date as YYYY-MM-DD in Brazil timezone', () => {
    const d = new Date('2025-06-15T12:00:00Z')
    const result = toDateStr(d)
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('getDateRange', () => {
  it('returns today for today period', () => {
    const range = getDateRange('today', '', '')
    expect(range.date_from).toBe(range.date_to)
    expect(range.date_from).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('returns custom range when provided', () => {
    const range = getDateRange('custom', '2025-01-01', '2025-01-31')
    expect(range.date_from).toBe('2025-01-01')
    expect(range.date_to).toBe('2025-01-31')
  })

  it('returns 30-day range for 30d period', () => {
    const range = getDateRange('30d', '', '')
    const from = new Date(range.date_from)
    const to = new Date(range.date_to)
    const diff = Math.round((to.getTime() - from.getTime()) / 86400000)
    expect(diff).toBeGreaterThanOrEqual(29)
    expect(diff).toBeLessThanOrEqual(31)
  })
})

describe('getComparisonRange', () => {
  it('returns previous period of same length for 7d', () => {
    const range = { date_from: '2025-01-08', date_to: '2025-01-14' }
    const comp = getComparisonRange('7d', range)
    expect(comp.date_from).toBe('2025-01-01')
    expect(comp.date_to).toBe('2025-01-07')
  })
})

describe('deriveMetrics', () => {
  it('returns zero metrics for empty raw', () => {
    const m = deriveMetrics(EMPTY_RAW)
    expect(m.receita_captada).toBe(0)
    expect(m.roas).toBe(0)
    expect(m.cac).toBe(0)
    expect(m.conversion_rate).toBe(0)
  })

  it('calculates ROAS correctly', () => {
    const raw = { ...EMPTY_RAW, receita_faturada: 10000, meta_spend: 2000, orders_faturados: 100 }
    const m = deriveMetrics(raw)
    expect(m.roas).toBe(5) // 10000 / 2000
  })

  it('calculates CAC correctly', () => {
    const raw = { ...EMPTY_RAW, orders_faturados: 50, meta_spend: 1000, google_spend: 500 }
    const m = deriveMetrics(raw)
    expect(m.cac).toBe(30) // 1500 / 50
  })

  it('uses GA4 sessions when available', () => {
    const raw = { ...EMPTY_RAW, has_ga4: true, ga4_sessions: 5000, shopify_sessions: 1000 }
    const m = deriveMetrics(raw)
    expect(m.total_sessions).toBe(5000)
  })

  it('falls back to Shopify sessions when no GA4', () => {
    const raw = { ...EMPTY_RAW, has_ga4: false, ga4_sessions: 5000, shopify_sessions: 1000 }
    const m = deriveMetrics(raw)
    expect(m.total_sessions).toBe(1000)
  })

  it('calculates conversion rate as orders/sessions', () => {
    const raw = { ...EMPTY_RAW, has_ga4: false, shopify_sessions: 1000, orders_faturados: 30 }
    const m = deriveMetrics(raw)
    expect(m.conversion_rate).toBe(3) // 30/1000 * 100
  })
})

describe('generateInsights', () => {
  const baseMetrics = deriveMetrics({
    ...EMPTY_RAW,
    receita_faturada: 50000,
    orders_faturados: 100,
    meta_spend: 5000,
    shopify_sessions: 10000,
    has_ga4: false,
  })

  it('returns empty for null goals', () => {
    expect(generateInsights(baseMetrics, null)).toHaveLength(0)
  })

  it('returns max 3 insights', () => {
    const badGoals = {
      meta_receita: 200000, meta_investimento: 1000,
      meta_cps: 0.1, meta_conversao: 10, meta_ticket: 2000, meta_roas: 20,
      days_in_month: 30, current_day: 15,
    }
    const insights = generateInsights(baseMetrics, badGoals)
    expect(insights.length).toBeLessThanOrEqual(3)
  })

  it('returns success insight when all goals met', () => {
    const easyGoals = {
      meta_receita: 10000, meta_investimento: 100000,
      meta_cps: 100, meta_conversao: 0.1, meta_ticket: 1, meta_roas: 0.1,
      days_in_month: 30, current_day: 15,
    }
    const insights = generateInsights(baseMetrics, easyGoals)
    expect(insights[0].type).toBe('success')
  })

  it('sorts by priority (lower = more important)', () => {
    const badGoals = {
      meta_receita: 200000, meta_investimento: 1000,
      meta_cps: 0.1, meta_conversao: 10, meta_ticket: 2000, meta_roas: 20,
      days_in_month: 30, current_day: 15,
    }
    const insights = generateInsights(baseMetrics, badGoals)
    for (let i = 1; i < insights.length; i++) {
      expect(insights[i].priority).toBeGreaterThanOrEqual(insights[i - 1].priority)
    }
  })
})

describe('formatting', () => {
  it('fmtCurrency formats BRL', () => {
    const result = fmtCurrency(1234.56)
    expect(result).toContain('1.234,56')
  })

  it('fmtCompact handles thousands', () => {
    expect(fmtCompact(1500)).toBe('1.5k')
    expect(fmtCompact(2500000)).toBe('2.5M')
    expect(fmtCompact(42)).toBe('42')
  })
})

describe('PERIODS', () => {
  it('has 8 period options', () => {
    expect(PERIODS).toHaveLength(8)
  })

  it('includes custom period', () => {
    expect(PERIODS.find(p => p.key === 'custom')).toBeDefined()
  })
})
