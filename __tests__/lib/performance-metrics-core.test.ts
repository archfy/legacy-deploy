// ═══════════════════════════════════════════════════════════════════════
// __tests__/lib/performance-metrics-core.test.ts
// Tests for lib/performance/metrics.ts — aggregation, funnel, yampi.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import {
  aggregateDailyAds, aggregateCampaigns, enrichCampaign,
  computeAdsTotals, computeFunnel, getCampaignSortValue,
  computeYampiTotals, aggregateYampiDaily, aggregateYampiTopProducts,
  aggregateYampiByState, aggregateYampiByPayment,
  type AdsRow, type YampiMetricRow, type YampiOrderRow,
} from '@/lib/performance/metrics'

const makeAd = (overrides: Partial<AdsRow> = {}): AdsRow => ({
  id: '1', date: '2026-03-01', campaign_id: 'c1', campaign_name: 'Camp 1',
  spend: 100, impressions: 10000, clicks: 200, conversions: 10, revenue: 500,
  cpm: 10, cpc: 0.5, ctr: 2, roas: 5, page_views: 150, outbound_clicks: 180,
  initiate_checkout: 30, add_payment_info: 20,
  ...overrides,
})

describe('aggregateDailyAds', () => {
  it('groups by date and sums', () => {
    const rows = [
      makeAd({ date: '2026-03-01', spend: 50, revenue: 200 }),
      makeAd({ date: '2026-03-01', spend: 30, revenue: 100 }),
      makeAd({ date: '2026-03-02', spend: 80, revenue: 300 }),
    ]
    const result = aggregateDailyAds(rows)
    expect(result).toHaveLength(2)
    expect(result[0].date).toBe('2026-03-01')
    expect(result[0].spend).toBe(80)
    expect(result[0].revenue).toBe(300)
    expect(result[1].spend).toBe(80)
  })
})

describe('aggregateCampaigns', () => {
  it('groups by campaign_id', () => {
    const rows = [
      makeAd({ campaign_id: 'c1', spend: 50 }),
      makeAd({ campaign_id: 'c1', spend: 50 }),
      makeAd({ campaign_id: 'c2', campaign_name: 'Camp 2', spend: 200 }),
    ]
    const result = aggregateCampaigns(rows)
    expect(result).toHaveLength(2)
    expect(result[0].spend).toBe(200) // c2 first (sorted by spend desc)
  })
})

describe('enrichCampaign', () => {
  it('computes ROAS, CPR, CPC, CTR for meta', () => {
    const c = { name: 'C', spend: 100, revenue: 300, impressions: 10000, clicks: 200, conversions: 10, outbound_clicks: 150 }
    const e = enrichCampaign(c, true)
    expect(e.roas).toBeCloseTo(3)
    expect(e.cpr).toBeCloseTo(10)
    expect(e.cpc).toBeCloseTo(100 / 150)
    expect(e.ctr).toBeCloseTo(2)
  })
})

describe('computeAdsTotals', () => {
  it('returns all KPIs', () => {
    const ads = [makeAd({ spend: 100, revenue: 500, conversions: 10 })]
    const daily = aggregateDailyAds(ads)
    const totals = computeAdsTotals(daily, ads)
    expect(totals.spend).toBe(100)
    expect(totals.revenue).toBe(500)
    expect(totals.roas).toBe(5)
    expect(totals.cpa).toBe(10)
  })
})

describe('computeFunnel', () => {
  it('returns null when all zeros', () => {
    const totals = computeAdsTotals([], [])
    expect(computeFunnel(totals)).toBeNull()
  })

  it('computes steps and finds max drop', () => {
    const ads = [makeAd()]
    const daily = aggregateDailyAds(ads)
    const totals = computeAdsTotals(daily, ads)
    const funnel = computeFunnel(totals)
    expect(funnel).not.toBeNull()
    expect(funnel!.steps).toHaveLength(5)
    expect(funnel!.maxDropIdx).toBeGreaterThanOrEqual(0)
  })
})

describe('getCampaignSortValue', () => {
  it('sorts by name lowercase', () => {
    const row = enrichCampaign({ name: 'Zebra', spend: 100, revenue: 200, impressions: 1000, clicks: 50, conversions: 5, outbound_clicks: 40 }, true)
    expect(getCampaignSortValue(row, 'name')).toBe('zebra')
    expect(getCampaignSortValue(row, 'spend')).toBe(100)
  })
})

describe('computeYampiTotals', () => {
  it('aggregates metrics', () => {
    const rows: YampiMetricRow[] = [
      { date: '2026-03-01', revenue: 1000, orders: 10, avg_ticket: 100, checkout_conversion: 60, pix_approval_rate: 90, cancellation_rate: 5 },
      { date: '2026-03-02', revenue: 2000, orders: 20, avg_ticket: 100, checkout_conversion: 70, pix_approval_rate: 80, cancellation_rate: 3 },
    ]
    const t = computeYampiTotals(rows)
    expect(t.revenue).toBe(3000)
    expect(t.orders).toBe(30)
    expect(t.avg_ticket).toBe(100)
    expect(t.checkout_conversion).toBeCloseTo(65)
    expect(t.pix_approval_rate).toBeCloseTo(85)
  })
})

describe('aggregateYampiDaily', () => {
  it('sums revenue per day for paid orders', () => {
    const orders: YampiOrderRow[] = [
      { order_id: '1', date: '2026-03-01', status: 'paid', payment_method: 'pix', coupon_code: null, state: 'SP', revenue: 100, items: [] },
      { order_id: '2', date: '2026-03-01', status: 'cancelled', payment_method: 'pix', coupon_code: null, state: 'SP', revenue: 50, items: [] },
      { order_id: '3', date: '2026-03-01', status: 'delivered', payment_method: 'pix', coupon_code: null, state: 'RJ', revenue: 200, items: [] },
    ]
    const result = aggregateYampiDaily(orders)
    expect(result).toHaveLength(1)
    expect(result[0].revenue).toBe(300) // cancelled excluded
  })
})

describe('aggregateYampiByState', () => {
  it('groups by state', () => {
    const orders: YampiOrderRow[] = [
      { order_id: '1', date: '2026-03-01', status: 'paid', payment_method: null, coupon_code: null, state: 'SP', revenue: 100, items: [] },
      { order_id: '2', date: '2026-03-01', status: 'paid', payment_method: null, coupon_code: null, state: 'SP', revenue: 200, items: [] },
      { order_id: '3', date: '2026-03-01', status: 'paid', payment_method: null, coupon_code: null, state: 'RJ', revenue: 50, items: [] },
    ]
    const result = aggregateYampiByState(orders)
    expect(result[0].state).toBe('SP')
    expect(result[0].revenue).toBe(300)
  })
})

describe('aggregateYampiByPayment', () => {
  it('normalizes payment method names', () => {
    const orders: YampiOrderRow[] = [
      { order_id: '1', date: '2026-03-01', status: 'paid', payment_method: 'pix', coupon_code: null, state: null, revenue: 100, items: [] },
      { order_id: '2', date: '2026-03-01', status: 'paid', payment_method: 'credit_card', coupon_code: null, state: null, revenue: 200, items: [] },
    ]
    const result = aggregateYampiByPayment(orders)
    const methods = result.map(r => r.method)
    expect(methods).toContain('PIX')
    expect(methods).toContain('Cartão')
  })
})

describe('aggregateYampiTopProducts', () => {
  it('returns top N products by revenue', () => {
    const orders: YampiOrderRow[] = [
      { order_id: '1', date: '2026-03-01', status: 'paid', payment_method: null, coupon_code: null, state: null, revenue: 100, items: [{ product_id: 'p1', name: 'Produto A', quantity: 2, price: 50 }] },
      { order_id: '2', date: '2026-03-01', status: 'paid', payment_method: null, coupon_code: null, state: null, revenue: 300, items: [{ product_id: 'p2', name: 'Produto B', quantity: 1, price: 300 }] },
    ]
    const result = aggregateYampiTopProducts(orders, 2)
    expect(result).toHaveLength(2)
    expect(result[0].name).toBe('Produto B')
  })
})
