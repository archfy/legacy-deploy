import { describe, it, expect } from 'vitest'
import { resolvePerformanceState, INITIAL_PERF_STATUS } from '@/lib/performance/state'
import { createRefreshState, computeStale, canRefreshNow, markFetched, markSynced, tickRefresh, STALE_THRESHOLD_MS, REFRESH_COOLDOWN_MS } from '@/lib/performance/runtime'

describe('Performance state model', () => {
  it('initial status is idle', () => { expect(INITIAL_PERF_STATUS.state).toBe('idle') })
  it('loading when loading=true', () => { expect(resolvePerformanceState({ loading: true, hasData: false, hasIntegration: true, fetchError: false, isStale: false }).state).toBe('loading') })
  it('error when fetchError=true', () => { const r = resolvePerformanceState({ loading: false, hasData: false, hasIntegration: true, fetchError: true, isStale: false }); expect(r.state).toBe('error'); expect(r.reason).toBe('fetch_failed') })
  it('empty_no_integration when no integration', () => { const r = resolvePerformanceState({ loading: false, hasData: false, hasIntegration: false, fetchError: false, isStale: false }); expect(r.state).toBe('empty'); expect(r.reason).toBe('empty_no_integration') })
  it('empty_no_data when has integration but no data', () => { const r = resolvePerformanceState({ loading: false, hasData: false, hasIntegration: true, fetchError: false, isStale: false }); expect(r.reason).toBe('empty_no_data') })
  it('stale when data exists but stale', () => { const r = resolvePerformanceState({ loading: false, hasData: true, hasIntegration: true, fetchError: false, isStale: true }); expect(r.state).toBe('stale'); expect(r.reason).toBe('stale_data') })
  it('ready when all good', () => { expect(resolvePerformanceState({ loading: false, hasData: true, hasIntegration: true, fetchError: false, isStale: false }).state).toBe('ready') })
  it('permission_denied takes priority', () => { expect(resolvePerformanceState({ loading: false, hasData: true, hasIntegration: true, fetchError: false, isStale: false, permissionDenied: true }).reason).toBe('permission_denied') })
})

describe('Performance runtime', () => {
  it('createRefreshState starts clean', () => { const s = createRefreshState(); expect(s.lastFetchAt).toBeNull(); expect(s.canRefresh).toBe(true) })
  it('computeStale returns true when null', () => { expect(computeStale(null)).toBe(true) })
  it('computeStale returns false when recent', () => { expect(computeStale(Date.now() - 1000)).toBe(false) })
  it('computeStale returns true when old', () => { expect(computeStale(Date.now() - STALE_THRESHOLD_MS - 1)).toBe(true) })
  it('canRefreshNow returns true when null', () => { expect(canRefreshNow(null)).toBe(true) })
  it('canRefreshNow returns false when too recent', () => { expect(canRefreshNow(Date.now())).toBe(false) })
  it('canRefreshNow returns true after cooldown', () => { expect(canRefreshNow(Date.now() - REFRESH_COOLDOWN_MS - 1)).toBe(true) })
  it('markFetched updates state', () => { const s = markFetched(createRefreshState()); expect(s.lastFetchAt).toBeGreaterThan(0); expect(s.fetchCount).toBe(1); expect(s.isStale).toBe(false) })
  it('markSynced clears stale', () => { const s = markSynced({ ...createRefreshState(), isStale: true }); expect(s.isStale).toBe(false) })
  it('tickRefresh recomputes', () => { const s = tickRefresh({ ...createRefreshState(), lastFetchAt: Date.now() - STALE_THRESHOLD_MS - 1 }); expect(s.isStale).toBe(true) })
})
