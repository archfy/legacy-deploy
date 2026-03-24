// ═══════════════════════════════════════════════════════════════════════
// lib/integrations/observability.ts
// ═══════════════════════════════════════════════════════════════════════
// Structured logging for integration operations.
//
// Every log entry is a JSON object with machine-parseable fields so that
// Sentry/Datadog/CloudWatch can:
//   - Alert on INT-CONFIG-* at P0 (infra misconfiguration)
//   - Alert on INT-CRYPTO-* at P0 (encryption broken)
//   - Dashboard sync_error_transient rate per provider
//   - Dashboard token_expired rate per provider
//   - Track circuit breaker events
//
// Usage in routes:
//   import { logIntegration } from '@/lib/integrations/observability'
//   logIntegration('sync_ok', { provider: 'meta_ads', workspace_id: 'ws-1', synced: 42 })
//   logIntegration('error', { provider: 'meta_ads', code: 'INT-PROVIDER-002', ... })
// ═══════════════════════════════════════════════════════════════════════

export type IntegrationLogLevel = 'info' | 'warn' | 'error' | 'fatal'

export type IntegrationLogEntry = {
  /** ISO timestamp */
  ts: string
  /** Log level */
  level: IntegrationLogLevel
  /** Event category: sync_ok, sync_error, circuit_open, backoff, token_expired, config_error, etc. */
  event: string
  /** Provider ID (meta_ads, google_ads, shopify, yampi, mercadolivre, ga4) */
  provider?: string
  /** Workspace ID */
  workspace_id?: string
  /** INT-* error code if applicable */
  code?: string
  /** Human-readable message */
  message: string
  /** Extra structured data (synced rows, circuit state, etc.) */
  data?: Record<string, unknown>
}

/**
 * Emit a structured integration log entry.
 *
 * In production, this outputs JSON to stdout (for log aggregators).
 * In dev/test, outputs a compact human-readable line.
 */
export function logIntegration(
  event: string,
  opts: {
    level?: IntegrationLogLevel
    provider?: string
    workspace_id?: string
    code?: string
    message?: string
    data?: Record<string, unknown>
  } = {},
): IntegrationLogEntry {
  const level = opts.level ?? inferLevel(event, opts.code)

  const entry: IntegrationLogEntry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(opts.provider ? { provider: opts.provider } : {}),
    ...(opts.workspace_id ? { workspace_id: opts.workspace_id } : {}),
    ...(opts.code ? { code: opts.code } : {}),
    message: opts.message ?? buildMessage(event, opts),
    ...(opts.data ? { data: opts.data } : {}),
  }

  // Emit
  const isProduction = process.env.NODE_ENV === 'production'
  const logFn = level === 'fatal' || level === 'error' ? console.error
    : level === 'warn' ? console.warn
    : console.log

  if (isProduction) {
    logFn(JSON.stringify(entry))
  } else {
    const tag = opts.code ? `[${opts.code}]` : `[${event}]`
    const prov = opts.provider ? ` ${opts.provider}` : ''
    const ws = opts.workspace_id ? ` ws=${opts.workspace_id}` : ''
    logFn(`${tag}${prov}${ws} ${entry.message}`, opts.data ?? '')
  }

  return entry
}

// ── Level inference from event/code ──

function inferLevel(event: string, code?: string): IntegrationLogLevel {
  if (code?.startsWith('INT-CONFIG') || code?.startsWith('INT-CRYPTO')) return 'fatal'
  if (code?.startsWith('INT-AUTH') || code?.startsWith('INT-PROVIDER')) return 'error'
  if (code?.startsWith('INT-DEDUP')) return 'warn'

  if (event.includes('circuit_open') || event.includes('permanent')) return 'error'
  if (event.includes('transient') || event.includes('backoff') || event.includes('token_expired')) return 'warn'
  if (event.includes('ok') || event.includes('success') || event.includes('cleared')) return 'info'

  return 'info'
}

function buildMessage(event: string, opts: { provider?: string; code?: string }): string {
  const parts = [event]
  if (opts.provider) parts.push(`provider=${opts.provider}`)
  if (opts.code) parts.push(`code=${opts.code}`)
  return parts.join(' ')
}

// ── Pre-built log helpers for common events ──

export function logSyncOk(provider: string, workspaceId: string, synced: number): IntegrationLogEntry {
  return logIntegration('sync_ok', {
    provider,
    workspace_id: workspaceId,
    message: `Synced ${synced} rows`,
    data: { synced },
  })
}

export function logSyncError(
  provider: string,
  workspaceId: string,
  status: 'sync_error_transient' | 'sync_error_permanent' | 'token_expired',
  error: string,
  code?: string,
): IntegrationLogEntry {
  return logIntegration(status, {
    level: status === 'token_expired' ? 'warn' : status === 'sync_error_transient' ? 'warn' : 'error',
    provider,
    workspace_id: workspaceId,
    code,
    message: error,
  })
}

export function logCircuitOpen(provider: string, failures: number, lastError: string): IntegrationLogEntry {
  return logIntegration('circuit_open', {
    level: 'error',
    provider,
    message: `Circuit breaker tripped after ${failures} consecutive failures`,
    data: { failures, lastError },
  })
}

export function logBackoff(provider: string, minutes: number, consecutiveRuns: number): IntegrationLogEntry {
  return logIntegration('backoff_active', {
    level: 'warn',
    provider,
    message: `Provider in back-off for ${minutes}min (run #${consecutiveRuns})`,
    data: { minutes, consecutiveRuns },
  })
}

export function logConfigError(code: string, provider: string, detail: string): IntegrationLogEntry {
  return logIntegration('config_error', {
    level: 'fatal',
    provider,
    code,
    message: detail,
  })
}
