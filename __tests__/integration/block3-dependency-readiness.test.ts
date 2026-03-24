import { describe, it, expect } from 'vitest'
import { createPerfDependencySnapshot, checkGa4Ready, checkFlowReadiness, type DependencyEntry } from '@/lib/performance/dependencies'
import { createInfDependencySnapshot } from '@/lib/influencers/dependencies'
import { PERF_DEP_EVENTS } from '@/lib/performance/observability'
import { INF_DEP_EVENTS } from '@/lib/influencers/observability'

describe('Block 3 dependency readiness model (GAP F2)', () => {
  it('creates performance snapshot with 7 dependencies', () => {
    const snap = createPerfDependencySnapshot()
    expect(Object.keys(snap)).toHaveLength(7)
    for (const dep of Object.values(snap)) {
      expect(dep.state).toBe('ready') // default
      expect(dep.lastCheckedAt).toBeNull()
    }
  })

  it('creates influencer snapshot with 4 dependencies', () => {
    const snap = createInfDependencySnapshot()
    expect(Object.keys(snap)).toHaveLength(4)
  })

  it('checkFlowReadiness: all ready = canProceed + not degraded', () => {
    const deps: DependencyEntry[] = [
      { name: 'supabase_metrics_rpc', state: 'ready', lastCheckedAt: Date.now() },
      { name: 'workspace_integrations', state: 'ready', lastCheckedAt: Date.now() },
    ]
    const flow = checkFlowReadiness('load_performance_dashboard', deps)
    expect(flow.canProceed).toBe(true)
    expect(flow.degraded).toBe(false)
    expect(flow.blockers).toHaveLength(0)
  })

  it('checkFlowReadiness: one unavailable = cannot proceed', () => {
    const deps: DependencyEntry[] = [
      { name: 'supabase_metrics_rpc', state: 'unavailable', lastCheckedAt: Date.now() },
      { name: 'workspace_integrations', state: 'ready', lastCheckedAt: Date.now() },
    ]
    const flow = checkFlowReadiness('load_performance_dashboard', deps)
    expect(flow.canProceed).toBe(false)
  })

  it('checkFlowReadiness: one stale = can proceed but degraded', () => {
    const deps: DependencyEntry[] = [
      { name: 'supabase_metrics_rpc', state: 'stale', lastCheckedAt: Date.now() },
    ]
    const flow = checkFlowReadiness('test', deps)
    expect(flow.canProceed).toBe(true)
    expect(flow.degraded).toBe(true)
  })

  it('checkFlowReadiness: optional degraded = degraded but proceed', () => {
    const req: DependencyEntry[] = [{ name: 'workspace_integrations', state: 'ready', lastCheckedAt: Date.now() }]
    const opt: DependencyEntry[] = [{ name: 'ga4_attribution', state: 'degraded', lastCheckedAt: Date.now() }]
    const flow = checkFlowReadiness('load_metrics', req, opt)
    expect(flow.canProceed).toBe(true)
    expect(flow.degraded).toBe(true)
  })

  it('checkGa4Ready: null integration = not_configured', () => {
    expect(checkGa4Ready(null).state).toBe('not_configured')
  })

  it('checkGa4Ready: no access_token = unauthorized', () => {
    expect(checkGa4Ready({ has_ga4: true, access_token: null, propertyId: 'P123' }).state).toBe('unauthorized')
  })

  it('PERF_DEP_EVENTS has 4 events', () => {
    expect(Object.keys(PERF_DEP_EVENTS)).toHaveLength(4)
    expect(PERF_DEP_EVENTS.DEPENDENCY_UNAVAILABLE).toBe('performance_dependency_unavailable')
    expect(PERF_DEP_EVENTS.REPORT_FALLBACK_USED).toBe('performance_report_fallback_used')
  })

  it('INF_DEP_EVENTS has 4 events', () => {
    expect(Object.keys(INF_DEP_EVENTS)).toHaveLength(4)
    expect(INF_DEP_EVENTS.DEPENDENCY_UNAVAILABLE).toBe('influencers_dependency_unavailable')
    expect(INF_DEP_EVENTS.YAMPI_OPERATION_BLOCKED).toBe('influencers_yampi_operation_blocked')
  })
})
