// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/scan-observability.ts
// Structured logging for scan/ingest operations.
//
// Production: JSON. Development: tagged lines.
// Same pattern as lib/integrations/observability.ts.
// ═══════════════════════════════════════════════════════════════════════

export type ScanLogEntry = {
  ts: string
  service: 'social-scan'
  event: string
  level: 'info' | 'warn' | 'error'
  workspace_id?: string
  message?: string
  duration_ms?: number
  data?: Record<string, unknown>
}

export function logScan(event: string, opts: {
  level?: 'info' | 'warn' | 'error'
  workspace_id?: string
  message?: string
  data?: Record<string, unknown>
  duration_ms?: number
} = {}): ScanLogEntry {
  const level = opts.level ?? (
    event.includes('failed') || event.includes('invalid') ? 'error' :
    event.includes('skip') || event.includes('retry') ? 'warn' : 'info'
  )

  const entry: ScanLogEntry = {
    ts: new Date().toISOString(),
    service: 'social-scan',
    event,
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
    logFn(`[${event}]${ws}${dur}`, opts.message ?? '', opts.data ?? '')
  }

  return entry
}
