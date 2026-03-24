// ═══════════════════════════════════════════════════════════════════════
// lib/performance/state.ts
// Formal state model for Performance Intelligence surfaces.
// ═══════════════════════════════════════════════════════════════════════

export type PerformanceState =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'empty'
  | 'stale'
  | 'error'

export type PerformanceReason =
  | 'empty_no_data'
  | 'empty_no_integration'
  | 'stale_data'
  | 'fetch_failed'
  | 'provider_unavailable'
  | 'permission_denied'
  | 'invalid_period'
  | 'report_failed'
  | 'goals_persist_failed'
  | null

export type PerformanceStatus = {
  state: PerformanceState
  reason: PerformanceReason
  lastFetchAt: number | null
  staleAt: number | null
}

export const INITIAL_PERF_STATUS: PerformanceStatus = {
  state: 'idle',
  reason: null,
  lastFetchAt: null,
  staleAt: null,
}

export function resolvePerformanceState(opts: {
  loading: boolean
  hasData: boolean
  hasIntegration: boolean
  fetchError: boolean
  isStale: boolean
  permissionDenied?: boolean
}): { state: PerformanceState; reason: PerformanceReason } {
  if (opts.permissionDenied) return { state: 'error', reason: 'permission_denied' }
  if (opts.loading) return { state: 'loading', reason: null }
  if (opts.fetchError) return { state: 'error', reason: 'fetch_failed' }
  if (!opts.hasIntegration) return { state: 'empty', reason: 'empty_no_integration' }
  if (opts.isStale && opts.hasData) return { state: 'stale', reason: 'stale_data' }
  if (!opts.hasData) return { state: 'empty', reason: 'empty_no_data' }
  return { state: 'ready', reason: null }
}
