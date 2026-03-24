// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/observability.ts
// Structured logging for Influencers Ops operations.
// ═══════════════════════════════════════════════════════════════════════

export type InfLogLevel = 'info' | 'warn' | 'error' | 'debug'

export type InfLogEntry = {
  ts: string; service: 'influencers-ops'; event: string; level: InfLogLevel
  workspace_id?: string; message?: string; duration_ms?: number; data?: Record<string, unknown>
}

export function logInfluencer(event: string, opts: {
  level?: InfLogLevel; workspace_id?: string; message?: string
  data?: Record<string, unknown>; duration_ms?: number
} = {}): InfLogEntry {
  const level = opts.level ?? 'info'
  const entry: InfLogEntry = {
    ts: new Date().toISOString(), service: 'influencers-ops', event: `inf:${event}`, level,
    ...(opts.workspace_id ? { workspace_id: opts.workspace_id } : {}),
    ...(opts.message ? { message: opts.message } : {}),
    ...(opts.duration_ms != null ? { duration_ms: opts.duration_ms } : {}),
    ...(opts.data ? { data: opts.data } : {}),
  }
  const logFn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log
  if (process.env.NODE_ENV === 'production') logFn(JSON.stringify(entry))
  else {
    const ws = opts.workspace_id ? ` ws=${opts.workspace_id}` : ''
    logFn(`[inf:${event}]${ws}`, opts.message ?? '', opts.data ?? '')
  }
  return entry
}

export const INF_EVENTS = {
  INFLUENCERS_LIST_LOADED: 'influencers_list_loaded',
  INFLUENCER_PERFORMANCE_COMPUTED: 'influencer_performance_computed',
  INFLUENCER_COUPON_CREATED: 'influencer_coupon_created',
  INFLUENCER_ORDERS_LOADED: 'influencer_orders_loaded',
  INFLUENCER_RENEWAL_UPDATED: 'influencer_renewal_updated',
  INFLUENCER_SEQUENCE_UPDATED: 'influencer_sequence_updated',
} as const

// Surface events (GAP 3)
export const INF_SURFACE_EVENTS = {
  INFLUENCER_FORM_OPENED: 'influencer_form_opened',
  INFLUENCER_FORM_SUBMITTED: 'influencer_form_submitted',
  INFLUENCER_RANKING_VIEW_OPENED: 'influencer_ranking_view_opened',
  INFLUENCER_COUPON_PREVIEW_OPENED: 'influencer_coupon_preview_opened',
} as const

// ── Timing helper ────────────────────────────────────────────────────

export async function withTiming<T>(fn: () => Promise<T>): Promise<{ result: T; duration_ms: number }> {
  const start = Date.now()
  const result = await fn()
  return { result, duration_ms: Date.now() - start }
}

// ── State & error observability (GAP F1) ─────────────────────────────

export const INF_STATE_EVENTS = {
  STATE_ENTERED: 'influencers_state_entered',
  ERROR_SURFACE_RENDERED: 'influencers_error_surface_rendered',
  EMPTY_SURFACE_RENDERED: 'influencers_empty_surface_rendered',
  RUNTIME_RECOVERED: 'influencers_runtime_recovered',
} as const

// ── Dependency & degradation observability (GAP F2) ──────────────────

export const INF_DEP_EVENTS = {
  DEPENDENCY_UNAVAILABLE: 'influencers_dependency_unavailable',
  DEPENDENCY_DEGRADED: 'influencers_dependency_degraded',
  GA4_FALLBACK_USED: 'influencers_ga4_fallback_used',
  YAMPI_OPERATION_BLOCKED: 'influencers_yampi_operation_blocked',
} as const

// ── Mutation observability (GAP F3) ──────────────────────────────────

export const INF_MUTATION_EVENTS = {
  MUTATION_STARTED: 'influencer_mutation_started',
  MUTATION_SUCCEEDED: 'influencer_mutation_succeeded',
  MUTATION_FAILED: 'influencer_mutation_failed',
  MUTATION_REPLAYED: 'influencer_mutation_replayed',
  COUPON_CREATE_STARTED: 'influencer_coupon_create_started',
  COUPON_CREATE_SUCCEEDED: 'influencer_coupon_create_succeeded',
  COUPON_CREATE_FAILED: 'influencer_coupon_create_failed',
  COUPON_CREATE_REPLAYED: 'influencer_coupon_create_replayed',
  SEQUENCE_UPDATE_BLOCKED: 'influencer_sequence_update_blocked',
  RENEWAL_UPDATE_BLOCKED: 'influencer_renewal_update_blocked',
} as const
