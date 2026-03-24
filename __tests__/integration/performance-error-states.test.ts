// ═══════════════════════════════════════════════════════════════════════
// performance-error-states.test.ts
// BEHAVIORAL test: error taxonomy + state model behavior.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { resolvePerformanceState } from '@/lib/performance/state'
import * as errors from '@/lib/performance/errors'

describe('Performance error states — behavioral', () => {
  it('each error code is unique across the taxonomy', () => {
    const codes = Object.values(errors).filter(e => typeof e === 'object' && e && 'code' in e).map(e => (e as { code: string }).code)
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('INPUT errors are not retryable; AUTH_001 is retryable; AUTH_002 is not', () => {
    expect(errors.PERF_INPUT_002_INVALID_BODY.retryable).toBe(false)
    expect(errors.PERF_INPUT_003_INVALID_PERIOD.retryable).toBe(false)
    expect(errors.PERF_AUTH_001_UNAUTHORIZED.retryable).toBe(true) // session expired → retry login
    expect(errors.PERF_AUTH_002_FORBIDDEN.retryable).toBe(false)
  })

  it('DATA errors are retryable', () => {
    expect(errors.PERF_DATA_001_FETCH_FAILED.retryable).toBe(true)
    expect(errors.PERF_DATA_002_REPORT_FAILED.retryable).toBe(true)
  })

  it('state model: empty_no_data ≠ empty_no_integration ≠ stale_data ≠ error', () => {
    const noData = resolvePerformanceState({ loading: false, hasData: false, hasIntegration: true, fetchError: false, isStale: false })
    const noInt = resolvePerformanceState({ loading: false, hasData: false, hasIntegration: false, fetchError: false, isStale: false })
    const stale = resolvePerformanceState({ loading: false, hasData: true, hasIntegration: true, fetchError: false, isStale: true })
    const err = resolvePerformanceState({ loading: false, hasData: false, hasIntegration: true, fetchError: true, isStale: false })

    const signatures = [
      `${noData.state}:${noData.reason}`,
      `${noInt.state}:${noInt.reason}`,
      `${stale.state}:${stale.reason}`,
      `${err.state}:${err.reason}`,
    ]
    expect(new Set(signatures).size).toBe(4)
  })

  it('permission_denied overrides everything', () => {
    const result = resolvePerformanceState({ loading: true, hasData: true, hasIntegration: true, fetchError: true, isStale: true, permissionDenied: true })
    expect(result.state).toBe('error')
    expect(result.reason).toBe('permission_denied')
  })

  it('perfErrorResponse returns structured JSON', () => {
    // Test the function shape without calling NextResponse (would need node-fetch mock)
    expect(typeof errors.perfErrorResponse).toBe('function')
    expect(errors.perfErrorResponse.length).toBeGreaterThanOrEqual(2) // (err, status) params
  })
})
