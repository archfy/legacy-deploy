import { describe, it, expect } from 'vitest'
import { checkYampiReady, checkYampiOrdersReady, checkFlowReadiness, type DependencyEntry } from '@/lib/influencers/dependencies'
import { resolveInfluencerState } from '@/lib/influencers/state'
import * as errors from '@/lib/influencers/errors'

describe('Yampi degradation (GAP F2)', () => {
  it('checkYampiReady: not_configured when not connected', () => {
    const dep = checkYampiReady(null, false)
    expect(dep.state).toBe('not_configured')
  })

  it('checkYampiReady: unavailable when alias null', () => {
    const dep = checkYampiReady(null, true)
    expect(dep.state).toBe('unavailable')
  })

  it('checkYampiReady: ready when alias + connected', () => {
    const dep = checkYampiReady('my-store', true)
    expect(dep.state).toBe('ready')
  })

  it('checkYampiOrdersReady: not_configured when disconnected', () => {
    expect(checkYampiOrdersReady(false).state).toBe('not_configured')
    expect(checkYampiOrdersReady(true).state).toBe('ready')
  })

  it('flow readiness blocks coupon creation when yampi unavailable', () => {
    const yampi: DependencyEntry = { name: 'yampi_coupon_api', state: 'unavailable', lastCheckedAt: Date.now() }
    const flow = checkFlowReadiness('create_coupon', [yampi])
    expect(flow.canProceed).toBe(false)
  })

  it('flow readiness passes for order preview when yampi ready', () => {
    const yampi: DependencyEntry = { name: 'yampi_orders_data', state: 'ready', lastCheckedAt: Date.now() }
    const flow = checkFlowReadiness('preview_orders', [yampi])
    expect(flow.canProceed).toBe(true)
  })

  it('state model degrades when yampi disconnected with data', () => {
    const state = resolveInfluencerState({ loading: false, hasData: true, yampiConnected: false, fetchError: false })
    expect(state.state).toBe('degraded')
    expect(state.reason).toBe('yampi_unavailable')
  })

  it('state model empties when yampi disconnected without data', () => {
    const state = resolveInfluencerState({ loading: false, hasData: false, yampiConnected: false, fetchError: false })
    expect(state.state).toBe('empty')
    expect(state.reason).toBe('empty_no_integration')
  })

  it('INF_DATA_009 through INF_DATA_011 cover yampi scenarios', () => {
    expect(errors.INF_DATA_009_YAMPI_NOT_CONFIGURED.retryable).toBe(false)
    expect(errors.INF_DATA_010_YAMPI_ALIAS.retryable).toBe(true)
    expect(errors.INF_DATA_011_YAMPI_NETWORK.retryable).toBe(true)
  })
})
