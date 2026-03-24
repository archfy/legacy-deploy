// ═══════════════════════════════════════════════════════════════════════
// lib/performance/observability.ts
// Structured logging for Performance Intelligence operations.
// ═══════════════════════════════════════════════════════════════════════

export type PerfLogLevel = 'info' | 'warn' | 'error' | 'debug'

export type PerfLogEntry = {
  ts: string; service: 'performance-intelligence'; event: string; level: PerfLogLevel
  workspace_id?: string; message?: string; duration_ms?: number; data?: Record<string, unknown>
}

export function logPerformance(event: string, opts: {
  level?: PerfLogLevel; workspace_id?: string; message?: string
  data?: Record<string, unknown>; duration_ms?: number
} = {}): PerfLogEntry {
  const level = opts.level ?? 'info'
  const entry: PerfLogEntry = {
    ts: new Date().toISOString(), service: 'performance-intelligence', event: `perf:${event}`, level,
    ...(opts.workspace_id ? { workspace_id: opts.workspace_id } : {}),
    ...(opts.message ? { message: opts.message } : {}),
    ...(opts.duration_ms != null ? { duration_ms: opts.duration_ms } : {}),
    ...(opts.data ? { data: opts.data } : {}),
  }
  const logFn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log
  if (process.env.NODE_ENV === 'production') logFn(JSON.stringify(entry))
  else {
    const ws = opts.workspace_id ? ` ws=${opts.workspace_id}` : ''
    logFn(`[perf:${event}]${ws}`, opts.message ?? '', opts.data ?? '')
  }
  return entry
}

// ── Canonical event names ────────────────────────────────────────────

export const PERF_EVENTS = {
  METRICS_DASHBOARD_LOADED: 'metrics_dashboard_loaded',
  PERFORMANCE_DASHBOARD_LOADED: 'performance_dashboard_loaded',
  PERFORMANCE_REPORT_GENERATED: 'performance_report_generated',
  PERFORMANCE_GOALS_COMPUTED: 'performance_goals_computed',
} as const

// Surface events (GAP 3)
export const PERF_SURFACE_EVENTS = {
  PERFORMANCE_GOALS_MODAL_OPENED: 'performance_goals_modal_opened',
  PERFORMANCE_SYNC_MODAL_OPENED: 'performance_sync_modal_opened',
  PERFORMANCE_INSIGHT_CLICKED: 'performance_insight_clicked',
} as const

// ── Timing helper ────────────────────────────────────────────────────

export async function withTiming<T>(fn: () => Promise<T>): Promise<{ result: T; duration_ms: number }> {
  const start = Date.now()
  const result = await fn()
  return { result, duration_ms: Date.now() - start }
}

// ── State & error observability (GAP F1) ─────────────────────────────

export const PERF_STATE_EVENTS = {
  STATE_ENTERED: 'performance_state_entered',
  STALE_DETECTED: 'performance_stale_detected',
  ERROR_SURFACE_RENDERED: 'performance_error_surface_rendered',
  GOALS_PERSISTED: 'performance_goals_persisted',
} as const

// ── Dependency & degradation observability (GAP F2) ──────────────────

export const PERF_DEP_EVENTS = {
  DEPENDENCY_UNAVAILABLE: 'performance_dependency_unavailable',
  DEPENDENCY_DEGRADED: 'performance_dependency_degraded',
  REPORT_FALLBACK_USED: 'performance_report_fallback_used',
  RUNTIME_STALE_FALLBACK: 'performance_runtime_stale_fallback_used',
} as const

// ── Mutation observability (GAP F3) ──────────────────────────────────

export const PERF_MUTATION_EVENTS = {
  GOAL_SAVE_STARTED: 'performance_goal_save_started',
  GOAL_SAVE_SUCCEEDED: 'performance_goal_save_succeeded',
  GOAL_SAVE_FAILED: 'performance_goal_save_failed',
  GOAL_SAVE_REPLAYED: 'performance_goal_save_replayed',
  GOAL_SAVE_BLOCKED: 'performance_goal_save_blocked',
  GOAL_SAVE_ROLLED_BACK: 'performance_goal_save_rolled_back',
  SYNC_TRIGGER_STARTED: 'performance_sync_trigger_started',
  SYNC_TRIGGER_SUCCEEDED: 'performance_sync_trigger_succeeded',
  SYNC_TRIGGER_FAILED: 'performance_sync_trigger_failed',
} as const
