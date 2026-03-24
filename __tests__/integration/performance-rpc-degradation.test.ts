import { describe, it, expect } from 'vitest'
import { resolvePerformanceState } from '@/lib/performance/state'
import { createRefreshState, markFetched, tickRefresh, STALE_THRESHOLD_MS } from '@/lib/performance/runtime'
import { checkFlowReadiness, createPerfDependencySnapshot, type DependencyEntry } from '@/lib/performance/dependencies'
import * as errors from '@/lib/performance/errors'

describe('Performance RPC degradation (GAP F2)', () => {
  it('flow readiness blocks when RPC is unavailable', () => {
    const rpc: DependencyEntry = { name: 'supabase_metrics_rpc', state: 'unavailable', lastCheckedAt: Date.now(), error: 'connection refused' }
    const integrations: DependencyEntry = { name: 'workspace_integrations', state: 'ready', lastCheckedAt: Date.now() }
    const flow = checkFlowReadiness('load_performance_dashboard', [rpc, integrations])
    expect(flow.canProceed).toBe(false)
    expect(flow.blockers).toHaveLength(1)
    expect(flow.blockers[0].name).toBe('supabase_metrics_rpc')
  })

  it('flow readiness degrades when RPC is stale', () => {
    const rpc: DependencyEntry = { name: 'supabase_metrics_rpc', state: 'stale', lastCheckedAt: Date.now() - 600000 }
    const flow = checkFlowReadiness('load_performance_dashboard', [rpc])
    expect(flow.canProceed).toBe(true)
    expect(flow.degraded).toBe(true)
    expect(flow.warnings).toHaveLength(1)
  })

  it('flow readiness passes when all ready', () => {
    const snap = createPerfDependencySnapshot()
    const deps = Object.values(snap)
    const flow = checkFlowReadiness('load_performance_dashboard', deps)
    expect(flow.canProceed).toBe(true)
    expect(flow.degraded).toBe(false)
  })

  it('state model enters error on fetch failure', () => {
    const state = resolvePerformanceState({ loading: false, hasData: false, hasIntegration: true, fetchError: true, isStale: false })
    expect(state.state).toBe('error')
    expect(state.reason).toBe('fetch_failed')
  })

  it('runtime: stale after threshold, recovers on fetch', () => {
    let rs = createRefreshState()
    rs = markFetched(rs)
    rs = { ...rs, lastFetchAt: Date.now() - STALE_THRESHOLD_MS - 1 }
    rs = tickRefresh(rs)
    expect(rs.isStale).toBe(true)
    rs = markFetched(rs)
    expect(rs.isStale).toBe(false)
  })

  it('PERF_DATA_006_RPC_FAILED is retryable', () => {
    expect(errors.PERF_DATA_006_RPC_FAILED.code).toBe('PERF-DATA-006')
    expect(errors.PERF_DATA_006_RPC_FAILED.retryable).toBe(true)
  })
})
