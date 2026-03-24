// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/observability.ts
// Structured logging for Social Listening CRUD operations.
//
// Production: emits JSON (Datadog/Sentry/CloudWatch parseable).
// Development: emits human-readable tagged lines.
//
// Usage:
//   logSocial('watchlist_created', { workspace_id: 'ws-1', data: { name: 'X' } })
//   logSocial('mention_list_fetched', { workspace_id: 'ws-1', duration_ms: 42 })
// ═══════════════════════════════════════════════════════════════════════

export type SlLogLevel = 'info' | 'warn' | 'error' | 'debug'

export type SlLogEntry = {
  ts: string
  service: 'social-listening'
  event: string
  level: SlLogLevel
  workspace_id?: string
  message?: string
  duration_ms?: number
  data?: Record<string, unknown>
}

export function logSocial(event: string, opts: {
  level?: SlLogLevel
  workspace_id?: string
  message?: string
  data?: Record<string, unknown>
  duration_ms?: number
} = {}): SlLogEntry {
  const level = opts.level ?? 'info'

  const entry: SlLogEntry = {
    ts: new Date().toISOString(),
    service: 'social-listening',
    event: `sl:${event}`,
    level,
    ...(opts.workspace_id ? { workspace_id: opts.workspace_id } : {}),
    ...(opts.message ? { message: opts.message } : {}),
    ...(opts.duration_ms != null ? { duration_ms: opts.duration_ms } : {}),
    ...(opts.data ? { data: opts.data } : {}),
  }

  const isProduction = process.env.NODE_ENV === 'production'
  const logFn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log

  if (isProduction) {
    logFn(JSON.stringify(entry))
  } else {
    const ws = opts.workspace_id ? ` ws=${opts.workspace_id}` : ''
    const dur = opts.duration_ms != null ? ` ${opts.duration_ms}ms` : ''
    logFn(`[sl:${event}]${ws}${dur}`, opts.message ?? '', opts.data ?? '')
  }

  return entry
}

export async function withTiming<T>(fn: () => Promise<T>): Promise<{ result: T; duration_ms: number }> {
  const start = Date.now()
  const result = await fn()
  return { result, duration_ms: Date.now() - start }
}

// ═══ Consolidated telemetry — numeric summary for dashboards ═══

export type ScanTelemetry = {
  workspace_id: string
  platform: string
  watchlists_scanned: number
  mentions_created: number
  mentions_skipped: number
  comments_ingested: number
  alerts_triggered: number
  errors_count: number
  duration_ms: number
  dedup_hit_rate: number
}

/**
 * Emit consolidated telemetry summary after a scan cycle.
 * Equivalent to logConsolidationTelemetry in Block 2.
 * 8 numeric fields for dashboard/alerting.
 */
export function logScanTelemetry(telemetry: ScanTelemetry): SlLogEntry {
  const total = telemetry.mentions_created + telemetry.mentions_skipped
  const dedupRate = total > 0 ? telemetry.mentions_skipped / total : 0

  return logSocial('scan_telemetry', {
    workspace_id: telemetry.workspace_id,
    duration_ms: telemetry.duration_ms,
    data: {
      platform: telemetry.platform,
      watchlists_scanned: telemetry.watchlists_scanned,
      mentions_created: telemetry.mentions_created,
      mentions_skipped: telemetry.mentions_skipped,
      comments_ingested: telemetry.comments_ingested,
      alerts_triggered: telemetry.alerts_triggered,
      errors_count: telemetry.errors_count,
      dedup_hit_rate: Math.round(dedupRate * 100) / 100,
    },
  })
}
