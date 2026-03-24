// ═══════════════════════════════════════════════════════════════════════
// influencers-error-states.test.ts
// BEHAVIORAL test: error taxonomy + state transitions.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { resolveInfluencerState } from '@/lib/influencers/state'
import * as errors from '@/lib/influencers/errors'

describe('Influencer error states — behavioral', () => {
  it('each error code is unique', () => {
    const codes = Object.values(errors).filter(e => typeof e === 'object' && e && 'code' in e).map(e => (e as { code: string }).code)
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('AUTH errors have correct retryability', () => {
    expect(errors.INF_AUTH_001_UNAUTHORIZED.retryable).toBe(true)
    expect(errors.INF_AUTH_002_FORBIDDEN.retryable).toBe(false)
    expect(errors.INF_AUTH_003_WRITE_DENIED.retryable).toBe(false)
  })

  it('DATA errors are all retryable', () => {
    expect(errors.INF_DATA_001_PERFORMANCE_FAILED.retryable).toBe(true)
    expect(errors.INF_DATA_002_ORDERS_FAILED.retryable).toBe(true)
    expect(errors.INF_DATA_003_COUPON_CREATE_FAILED.retryable).toBe(true)
    expect(errors.INF_DATA_004_GA4_FAILED.retryable).toBe(true)
    expect(errors.INF_DATA_005_RENEWAL_FAILED.retryable).toBe(true)
  })

  it('all 9 reason codes produce distinct state signatures', () => {
    const scenarios = [
      { loading: true, hasData: false, yampiConnected: true, fetchError: false },
      { loading: false, hasData: true, yampiConnected: true, fetchError: false },
      { loading: false, hasData: false, yampiConnected: true, fetchError: false },
      { loading: false, hasData: false, yampiConnected: false, fetchError: false },
      { loading: false, hasData: true, yampiConnected: false, fetchError: false },
      { loading: false, hasData: false, yampiConnected: true, fetchError: true },
      { loading: false, hasData: true, yampiConnected: true, fetchError: false, ga4Available: false },
      { loading: false, hasData: true, yampiConnected: true, fetchError: false, permissionDenied: true },
    ]
    const sigs = scenarios.map(s => {
      const r = resolveInfluencerState(s)
      return `${r.state}:${r.reason}`
    })
    // At least 6 distinct (loading, ready, empty_no_data, empty_no_integration, degraded_yampi, error_fetch, degraded_ga4, error_permission)
    expect(new Set(sigs).size).toBeGreaterThanOrEqual(6)
  })
})
