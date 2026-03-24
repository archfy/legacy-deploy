import { describe, it, expect } from 'vitest'
import { resolveInfluencerState, INITIAL_INF_STATUS } from '@/lib/influencers/state'
import { createInfRefreshState, canFetchGa4Now, markFetched, markGa4Fetched, tickRefresh } from '@/lib/influencers/runtime'

describe('Influencer state model', () => {
  it('initial is idle', () => { expect(INITIAL_INF_STATUS.state).toBe('idle') })
  it('loading', () => { expect(resolveInfluencerState({ loading: true, hasData: false, yampiConnected: true, fetchError: false }).state).toBe('loading') })
  it('error on fetch fail', () => { const r = resolveInfluencerState({ loading: false, hasData: false, yampiConnected: true, fetchError: true }); expect(r.state).toBe('error'); expect(r.reason).toBe('fetch_failed') })
  it('empty_no_integration when yampi disconnected and no data', () => { const r = resolveInfluencerState({ loading: false, hasData: false, yampiConnected: false, fetchError: false }); expect(r.reason).toBe('empty_no_integration') })
  it('degraded when yampi disconnected but has data', () => { const r = resolveInfluencerState({ loading: false, hasData: true, yampiConnected: false, fetchError: false }); expect(r.state).toBe('degraded'); expect(r.reason).toBe('yampi_unavailable') })
  it('degraded when ga4 unavailable', () => { const r = resolveInfluencerState({ loading: false, hasData: true, yampiConnected: true, fetchError: false, ga4Available: false }); expect(r.state).toBe('degraded'); expect(r.reason).toBe('ga4_unavailable') })
  it('ready when all good', () => { expect(resolveInfluencerState({ loading: false, hasData: true, yampiConnected: true, fetchError: false }).state).toBe('ready') })
  it('permission_denied takes priority', () => { expect(resolveInfluencerState({ loading: false, hasData: true, yampiConnected: true, fetchError: false, permissionDenied: true }).reason).toBe('permission_denied') })
})

describe('Influencer runtime', () => {
  it('createInfRefreshState clean', () => { const s = createInfRefreshState(); expect(s.canRefresh).toBe(true); expect(s.canFetchGa4).toBe(true) })
  it('markFetched increments', () => { const s = markFetched(createInfRefreshState()); expect(s.fetchCount).toBe(1) })
  it('markGa4Fetched updates', () => { const s = markGa4Fetched(createInfRefreshState()); expect(s.lastGa4At).toBeGreaterThan(0) })
  it('canFetchGa4Now true when null', () => { expect(canFetchGa4Now(null)).toBe(true) })
  it('canFetchGa4Now false when recent', () => { expect(canFetchGa4Now(Date.now())).toBe(false) })
  it('tickRefresh recomputes both', () => { const s = tickRefresh({ ...createInfRefreshState(), lastFetchAt: 1 }); expect(s.canRefresh).toBe(true) })
})
