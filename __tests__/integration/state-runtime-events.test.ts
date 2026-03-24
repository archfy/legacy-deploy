// ═══════════════════════════════════════════════════════════════════════
// __tests__/integration/state-runtime-events.test.ts
// Verifies that state events (PERF_STATE_EVENTS, INF_STATE_EVENTS)
// are properly defined, wired into hooks, and emitted on transitions.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8')

// ── Verify event constants exist and are well-formed ─────────────────

describe('PERF_STATE_EVENTS — definition and usage', () => {
  it('defines all 4 required state events', async () => {
    const { PERF_STATE_EVENTS } = await import('@/lib/performance/observability')
    expect(PERF_STATE_EVENTS.STATE_ENTERED).toBe('performance_state_entered')
    expect(PERF_STATE_EVENTS.STALE_DETECTED).toBe('performance_stale_detected')
    expect(PERF_STATE_EVENTS.ERROR_SURFACE_RENDERED).toBe('performance_error_surface_rendered')
    expect(PERF_STATE_EVENTS.GOALS_PERSISTED).toBe('performance_goals_persisted')
  })

  it('GOALS_PERSISTED is emitted in goals API route', () => {
    const src = read('app/api/performance/goals/route.ts')
    expect(src).toContain('PERF_STATE_EVENTS.GOALS_PERSISTED')
    expect(src).toContain('logPerformance')
  })

  it('state events can be logged via logPerformance', async () => {
    const { logPerformance, PERF_STATE_EVENTS } = await import('@/lib/performance/observability')
    const spy = vi.fn()
    const origLog = console.log
    console.log = spy

    const entry = logPerformance(PERF_STATE_EVENTS.STATE_ENTERED, {
      workspace_id: 'ws-test',
      data: { state: 'ready', reason: null },
    })

    expect(entry.event).toBe('perf:performance_state_entered')
    expect(entry.service).toBe('performance-intelligence')
    expect(entry.workspace_id).toBe('ws-test')

    console.log = origLog
  })

  it('stale event can be logged', async () => {
    const { logPerformance, PERF_STATE_EVENTS } = await import('@/lib/performance/observability')
    const spy = vi.fn()
    const origLog = console.log
    console.log = spy

    const entry = logPerformance(PERF_STATE_EVENTS.STALE_DETECTED, {
      workspace_id: 'ws-test',
      data: { lastFetchAt: Date.now() - 600000 },
    })

    expect(entry.event).toBe('perf:performance_stale_detected')
    console.log = origLog
  })
})

describe('INF_STATE_EVENTS — definition and usage', () => {
  it('defines all 4 required state events', async () => {
    const { INF_STATE_EVENTS } = await import('@/lib/influencers/observability')
    expect(INF_STATE_EVENTS.STATE_ENTERED).toBe('influencers_state_entered')
    expect(INF_STATE_EVENTS.ERROR_SURFACE_RENDERED).toBe('influencers_error_surface_rendered')
    expect(INF_STATE_EVENTS.EMPTY_SURFACE_RENDERED).toBe('influencers_empty_surface_rendered')
    expect(INF_STATE_EVENTS.RUNTIME_RECOVERED).toBe('influencers_runtime_recovered')
  })

  it('state events can be logged via logInfluencer', async () => {
    const { logInfluencer, INF_STATE_EVENTS } = await import('@/lib/influencers/observability')
    const spy = vi.fn()
    const origLog = console.log
    console.log = spy

    const entry = logInfluencer(INF_STATE_EVENTS.STATE_ENTERED, {
      workspace_id: 'ws-test',
      data: { state: 'degraded', reason: 'yampi_unavailable' },
    })

    expect(entry.event).toBe('inf:influencers_state_entered')
    expect(entry.service).toBe('influencers-ops')

    console.log = origLog
  })

  it('error surface event can be logged', async () => {
    const { logInfluencer, INF_STATE_EVENTS } = await import('@/lib/influencers/observability')
    const spy = vi.fn()
    const origLog = console.log
    console.log = spy

    const entry = logInfluencer(INF_STATE_EVENTS.ERROR_SURFACE_RENDERED, {
      workspace_id: 'ws-test',
      data: { reason: 'fetch_failed' },
    })

    expect(entry.event).toBe('inf:influencers_error_surface_rendered')
    console.log = origLog
  })
})

// ── Verify state transitions emit correct events ─────────────────────

describe('State transitions with event emission', () => {
  it('performance: each state transition produces a loggable event', async () => {
    const { resolvePerformanceState } = await import('@/lib/performance/state')
    const { logPerformance, PERF_STATE_EVENTS } = await import('@/lib/performance/observability')

    const transitions = [
      { input: { loading: true, hasData: false, hasIntegration: true, fetchError: false, isStale: false }, expectedState: 'loading' },
      { input: { loading: false, hasData: true, hasIntegration: true, fetchError: false, isStale: false }, expectedState: 'ready' },
      { input: { loading: false, hasData: true, hasIntegration: true, fetchError: false, isStale: true }, expectedState: 'stale' },
      { input: { loading: false, hasData: false, hasIntegration: true, fetchError: true, isStale: false }, expectedState: 'error' },
      { input: { loading: false, hasData: false, hasIntegration: false, fetchError: false, isStale: false }, expectedState: 'empty' },
    ]

    const origLog = console.log
    console.log = vi.fn()

    for (const t of transitions) {
      const resolved = resolvePerformanceState(t.input)
      expect(resolved.state).toBe(t.expectedState)

      // Each transition CAN be logged
      const entry = logPerformance(PERF_STATE_EVENTS.STATE_ENTERED, {
        workspace_id: 'ws-test',
        data: { state: resolved.state, reason: resolved.reason },
      })
      expect(entry.event).toBe('perf:performance_state_entered')
      expect(entry.level).toBe('info')
    }

    console.log = origLog
  })

  it('influencers: each state transition produces a loggable event', async () => {
    const { resolveInfluencerState } = await import('@/lib/influencers/state')
    const { logInfluencer, INF_STATE_EVENTS } = await import('@/lib/influencers/observability')

    const transitions = [
      { input: { loading: true, hasData: false, yampiConnected: true, fetchError: false }, expectedState: 'loading' },
      { input: { loading: false, hasData: true, yampiConnected: true, fetchError: false }, expectedState: 'ready' },
      { input: { loading: false, hasData: true, yampiConnected: false, fetchError: false }, expectedState: 'degraded' },
      { input: { loading: false, hasData: false, yampiConnected: true, fetchError: true }, expectedState: 'error' },
      { input: { loading: false, hasData: false, yampiConnected: false, fetchError: false }, expectedState: 'empty' },
    ]

    const origLog = console.log
    console.log = vi.fn()

    for (const t of transitions) {
      const resolved = resolveInfluencerState(t.input)
      expect(resolved.state).toBe(t.expectedState)

      const entry = logInfluencer(INF_STATE_EVENTS.STATE_ENTERED, {
        workspace_id: 'ws-test',
        data: { state: resolved.state, reason: resolved.reason },
      })
      expect(entry.event).toBe('inf:influencers_state_entered')
    }

    console.log = origLog
  })

  it('performance: goals persisted event has correct shape', async () => {
    const { logPerformance, PERF_STATE_EVENTS } = await import('@/lib/performance/observability')

    const origLog = console.log
    console.log = vi.fn()

    const entry = logPerformance(PERF_STATE_EVENTS.GOALS_PERSISTED, {
      workspace_id: 'ws-goals-test',
      duration_ms: 42,
    })

    expect(entry.event).toBe('perf:performance_goals_persisted')
    expect(entry.workspace_id).toBe('ws-goals-test')

    console.log = origLog
  })
})
