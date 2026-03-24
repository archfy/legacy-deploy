// ═══════════════════════════════════════════════════════════════════════
// lib/creators/observability.ts
// Structured logging for Creator Intelligence operations.
//
// Production: JSON (Datadog/Sentry/CloudWatch parseable).
// Development: human-readable tagged lines.
//
// Usage:
//   logCreator('creator_profile_created', { workspace_id: 'ws-1', data: { handle: '@x' } })
// ═══════════════════════════════════════════════════════════════════════

export type CreatorLogLevel = 'info' | 'warn' | 'error' | 'debug'

export type CreatorLogEntry = {
  ts: string
  service: 'creator-intelligence'
  event: string
  level: CreatorLogLevel
  workspace_id?: string
  message?: string
  duration_ms?: number
  data?: Record<string, unknown>
}

export function logCreator(event: string, opts: {
  level?: CreatorLogLevel
  workspace_id?: string
  message?: string
  data?: Record<string, unknown>
  duration_ms?: number
} = {}): CreatorLogEntry {
  const level = opts.level ?? 'info'

  const entry: CreatorLogEntry = {
    ts: new Date().toISOString(),
    service: 'creator-intelligence',
    event: `ci:${event}`,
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
    logFn(`[ci:${event}]${ws}${dur}`, opts.message ?? '', opts.data ?? '')
  }

  return entry
}

export async function withTiming<T>(fn: () => Promise<T>): Promise<{ result: T; duration_ms: number }> {
  const start = Date.now()
  const result = await fn()
  return { result, duration_ms: Date.now() - start }
}
