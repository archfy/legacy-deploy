// ═══════════════════════════════════════════════════════════════════════
// __tests__/lib/influencer-renewals-sequences-core.test.ts
// Structural + contract tests for renewals, sequences, observability.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { existsSync } from 'fs'
import { resolve } from 'path'

// ── Structural: files exist ──────────────────────────────────────────

const ROOT = resolve(__dirname, '..', '..')

describe('Renewals module exists', () => {
  it('lib/influencers/renewals.ts exists', () => {
    expect(existsSync(resolve(ROOT, 'lib/influencers/renewals.ts'))).toBe(true)
  })
  it('exports listRenewals, createRenewal, updateRenewal', async () => {
    const mod = await import('@/lib/influencers/renewals')
    expect(typeof mod.listRenewals).toBe('function')
    expect(typeof mod.createRenewal).toBe('function')
    expect(typeof mod.updateRenewal).toBe('function')
  })
})

describe('Sequences module exists', () => {
  it('lib/influencers/sequences.ts exists', () => {
    expect(existsSync(resolve(ROOT, 'lib/influencers/sequences.ts'))).toBe(true)
  })
  it('exports listSequences, replaceSequences, updateSequence', async () => {
    const mod = await import('@/lib/influencers/sequences')
    expect(typeof mod.listSequences).toBe('function')
    expect(typeof mod.replaceSequences).toBe('function')
    expect(typeof mod.updateSequence).toBe('function')
  })
})

describe('Orders module exists', () => {
  it('lib/influencers/orders.ts exists', () => {
    expect(existsSync(resolve(ROOT, 'lib/influencers/orders.ts'))).toBe(true)
  })
  it('exports fetchCouponOrders, fetchOrdersByCoupon, previewCoupon', async () => {
    const mod = await import('@/lib/influencers/orders')
    expect(typeof mod.fetchCouponOrders).toBe('function')
    expect(typeof mod.fetchOrdersByCoupon).toBe('function')
    expect(typeof mod.previewCoupon).toBe('function')
  })
})

describe('Coupons module exists', () => {
  it('lib/influencers/coupons.ts exists', () => {
    expect(existsSync(resolve(ROOT, 'lib/influencers/coupons.ts'))).toBe(true)
  })
  it('exports resolveYampiAlias, createYampiCoupon', async () => {
    const mod = await import('@/lib/influencers/coupons')
    expect(typeof mod.resolveYampiAlias).toBe('function')
    expect(typeof mod.createYampiCoupon).toBe('function')
  })
})

// ── Observability ────────────────────────────────────────────────────

describe('Performance observability', () => {
  it('logPerformance returns structured entry', async () => {
    const { logPerformance, PERF_EVENTS } = await import('@/lib/performance/observability')
    const entry = logPerformance(PERF_EVENTS.METRICS_DASHBOARD_LOADED, {
      workspace_id: 'ws-test', data: { count: 5 },
    })
    expect(entry.service).toBe('performance-intelligence')
    expect(entry.event).toBe('perf:metrics_dashboard_loaded')
    expect(entry.workspace_id).toBe('ws-test')
    expect(entry.level).toBe('info')
  })

  it('PERF_EVENTS has all required events', async () => {
    const { PERF_EVENTS } = await import('@/lib/performance/observability')
    expect(PERF_EVENTS.METRICS_DASHBOARD_LOADED).toBeDefined()
    expect(PERF_EVENTS.PERFORMANCE_DASHBOARD_LOADED).toBeDefined()
    expect(PERF_EVENTS.PERFORMANCE_REPORT_GENERATED).toBeDefined()
    expect(PERF_EVENTS.PERFORMANCE_GOALS_COMPUTED).toBeDefined()
  })
})

describe('Influencers observability', () => {
  it('logInfluencer returns structured entry', async () => {
    const { logInfluencer, INF_EVENTS } = await import('@/lib/influencers/observability')
    const entry = logInfluencer(INF_EVENTS.INFLUENCER_COUPON_CREATED, {
      workspace_id: 'ws-test', data: { coupon_code: 'TEST' },
    })
    expect(entry.service).toBe('influencers-ops')
    expect(entry.event).toBe('inf:influencer_coupon_created')
  })

  it('INF_EVENTS has all required events', async () => {
    const { INF_EVENTS } = await import('@/lib/influencers/observability')
    expect(INF_EVENTS.INFLUENCERS_LIST_LOADED).toBeDefined()
    expect(INF_EVENTS.INFLUENCER_PERFORMANCE_COMPUTED).toBeDefined()
    expect(INF_EVENTS.INFLUENCER_COUPON_CREATED).toBeDefined()
    expect(INF_EVENTS.INFLUENCER_ORDERS_LOADED).toBeDefined()
    expect(INF_EVENTS.INFLUENCER_RENEWAL_UPDATED).toBeDefined()
    expect(INF_EVENTS.INFLUENCER_SEQUENCE_UPDATED).toBeDefined()
  })
})

// ── DB module ────────────────────────────────────────────────────────

describe('Influencers DB module', () => {
  it('lib/influencers/db.ts exists and exports computeAllPerformance', async () => {
    expect(existsSync(resolve(ROOT, 'lib/influencers/db.ts'))).toBe(true)
    const mod = await import('@/lib/influencers/db')
    expect(typeof mod.computeAllPerformance).toBe('function')
  })
})

describe('Performance DB module', () => {
  it('lib/performance/db.ts exists and exports core functions', async () => {
    expect(existsSync(resolve(ROOT, 'lib/performance/db.ts'))).toBe(true)
    const mod = await import('@/lib/performance/db')
    expect(typeof mod.fetchPerformanceMetrics).toBe('function')
    expect(typeof mod.fetchIntegrationsStatus).toBe('function')
    expect(typeof mod.fetchGoalsFromPlan).toBe('function')
  })
})
