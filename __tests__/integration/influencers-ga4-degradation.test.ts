import { describe, it, expect } from 'vitest'
import { checkInfGa4Ready, checkFlowReadiness, type DependencyEntry } from '@/lib/influencers/dependencies'
import { resolveInfluencerState } from '@/lib/influencers/state'
import * as errors from '@/lib/influencers/errors'

describe('GA4 attribution degradation (GAP F2)', () => {
  it('checkInfGa4Ready: not_configured when no GA4', () => {
    const dep = checkInfGa4Ready(false, false)
    expect(dep.state).toBe('not_configured')
  })

  it('checkInfGa4Ready: unauthorized when no token', () => {
    const dep = checkInfGa4Ready(true, false)
    expect(dep.state).toBe('unauthorized')
  })

  it('checkInfGa4Ready: ready when both present', () => {
    const dep = checkInfGa4Ready(true, true)
    expect(dep.state).toBe('ready')
  })

  it('flow readiness blocks attribution when GA4 not configured', () => {
    const ga4: DependencyEntry = { name: 'ga4_attribution', state: 'not_configured', lastCheckedAt: Date.now() }
    const flow = checkFlowReadiness('fetch_ga4_attribution', [ga4])
    expect(flow.canProceed).toBe(false)
    expect(flow.blockers[0].name).toBe('ga4_attribution')
  })

  it('state model degrades when ga4 unavailable', () => {
    const state = resolveInfluencerState({ loading: false, hasData: true, yampiConnected: true, fetchError: false, ga4Available: false })
    expect(state.state).toBe('degraded')
    expect(state.reason).toBe('ga4_unavailable')
  })

  it('INF_DATA_006 through INF_DATA_008 cover ga4 scenarios', () => {
    expect(errors.INF_DATA_006_GA4_NOT_CONFIGURED.retryable).toBe(false)
    expect(errors.INF_DATA_007_GA4_PERMISSION.retryable).toBe(true)
    expect(errors.INF_DATA_008_GA4_PROVIDER.retryable).toBe(true)
  })

  it('infEnvelope produces Block3ErrorEnvelope for GA4', () => {
    const env = errors.infEnvelope(errors.INF_DATA_006_GA4_NOT_CONFIGURED, 'ga4_not_configured', { dependency: 'ga4_attribution', degraded: true })
    expect(env.ok).toBe(false)
    expect(env.domain).toBe('influencers')
    expect(env.reason_code).toBe('ga4_not_configured')
    expect(env.dependency).toBe('ga4_attribution')
  })
})
