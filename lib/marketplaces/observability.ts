// ═══════════════════════════════════════════════════════════════════════
// lib/marketplaces/observability.ts
// ═══════════════════════════════════════════════════════════════════════
// Structured logging for marketplace operations.
//
// Covers:
//   - Consolidation events (aggregation, health assessment)
//   - Data origin tracking (auto vs manual)
//   - Fiscal drift detection (tax config changes)
//   - Manual entry operations
//   - Error classification
//
// In production: JSON to stdout for log aggregators.
// In dev/test: compact human-readable line.
// ═══════════════════════════════════════════════════════════════════════

export type MkLogLevel = 'info' | 'warn' | 'error'

export type MkLogEntry = {
  ts: string
  level: MkLogLevel
  block: 'marketplaces'
  event: string
  marketplace?: string
  workspace_id?: string
  message: string
  duration_ms?: number
  data?: Record<string, unknown>
}

/**
 * Emit a structured marketplace log entry.
 */
export function logMarketplace(
  event: string,
  opts: {
    level?: MkLogLevel
    marketplace?: string
    workspace_id?: string
    message?: string
    duration_ms?: number
    data?: Record<string, unknown>
  } = {},
): MkLogEntry {
  const level = opts.level ?? inferLevel(event)

  const entry: MkLogEntry = {
    ts: new Date().toISOString(),
    level,
    block: 'marketplaces',
    event,
    ...(opts.marketplace ? { marketplace: opts.marketplace } : {}),
    ...(opts.workspace_id ? { workspace_id: opts.workspace_id } : {}),
    message: opts.message ?? event,
    ...(opts.duration_ms !== undefined ? { duration_ms: opts.duration_ms } : {}),
    ...(opts.data ? { data: opts.data } : {}),
  }

  const isProduction = process.env.NODE_ENV === 'production'
  const logFn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log

  if (isProduction) {
    logFn(JSON.stringify(entry))
  } else {
    const mk = opts.marketplace ? ` ${opts.marketplace}` : ''
    const ws = opts.workspace_id ? ` ws=${opts.workspace_id}` : ''
    logFn(`[mk:${event}]${mk}${ws} ${entry.message}`, opts.data ?? '')
  }

  return entry
}

function inferLevel(event: string): MkLogLevel {
  if (event.includes('error') || event.includes('fail')) return 'error'
  if (event.includes('drift') || event.includes('stale') || event.includes('inconsist')) return 'warn'
  return 'info'
}

// ── Pre-built helpers ──

/** Log a consolidated aggregation */
export function logConsolidation(
  workspaceId: string,
  marketplaceCount: number,
  period: string,
  opts?: { autoCount?: number; manualCount?: number; duration_ms?: number },
): MkLogEntry {
  return logMarketplace('consolidation', {
    workspace_id: workspaceId,
    duration_ms: opts?.duration_ms,
    message: `Aggregated ${marketplaceCount} marketplaces for ${period}`,
    data: { marketplaceCount, period, ...opts },
  })
}

/** Log health assessment result with severity */
export function logHealthAssessment(
  workspaceId: string,
  marketplace: string,
  status: string,
  completeness: number,
  severity?: string,
  staleDays?: number,
): MkLogEntry {
  const level: MkLogLevel = severity === 'critical' ? 'error' : status === 'error' ? 'error' : status === 'stale' ? 'warn' : 'info'
  return logMarketplace('health_assessed', {
    level,
    marketplace,
    workspace_id: workspaceId,
    message: severity === 'critical'
      ? `CRITICAL: ${marketplace} data ${staleDays}d stale — immediate attention required`
      : `Health: ${status}, completeness: ${(completeness * 100).toFixed(0)}%`,
    data: { status, completeness, severity, staleDays },
  })
}

/** Log manual data entry */
export function logManualEntry(
  workspaceId: string,
  marketplace: string,
  date: string,
  revenue: number,
): MkLogEntry {
  return logMarketplace('manual_entry', {
    marketplace,
    workspace_id: workspaceId,
    message: `Manual entry: ${date}, revenue=${revenue}`,
    data: { date, revenue },
  })
}

/** Log tax config change with drift detection */
export function logTaxConfigChange(
  workspaceId: string,
  marketplace: string,
  oldRate: number | undefined,
  newRate: number,
  field: string,
): MkLogEntry {
  const isDrift = oldRate !== undefined && oldRate !== newRate
  return logMarketplace(isDrift ? 'tax_drift' : 'tax_config_updated', {
    level: isDrift ? 'warn' : 'info',
    marketplace,
    workspace_id: workspaceId,
    message: isDrift
      ? `Tax drift: ${field} changed from ${oldRate}% to ${newRate}%`
      : `Tax config set: ${field}=${newRate}%`,
    data: { field, oldRate, newRate, isDrift },
  })
}

/** Log revenue drift between auto and manual sources */
export function logAutoManualDrift(
  workspaceId: string,
  marketplace: string,
  driftPercent: number,
  autoRevenue: number,
  manualRevenue: number,
  severity: string,
): MkLogEntry {
  return logMarketplace('auto_manual_drift', {
    level: severity === 'critical' ? 'error' : 'warn',
    marketplace,
    workspace_id: workspaceId,
    message: `Revenue drift ${driftPercent.toFixed(1)}%: auto R$${autoRevenue.toFixed(0)} vs manual R$${manualRevenue.toFixed(0)}`,
    data: { driftPercent, autoRevenue, manualRevenue, severity },
  })
}

/** Log consolidated telemetry summary */
export function logConsolidationTelemetry(
  workspaceId: string,
  stats: {
    totalMarketplaces: number
    freshCount: number
    staleCount: number
    emptyCount: number
    errorCount: number
    criticalCount: number
    reliability: number
    duration_ms: number
  },
): MkLogEntry {
  const level: MkLogLevel = stats.criticalCount > 0 ? 'error' : stats.staleCount > 0 ? 'warn' : 'info'
  return logMarketplace('consolidation_telemetry', {
    level,
    workspace_id: workspaceId,
    duration_ms: stats.duration_ms,
    message: `Reliability ${(stats.reliability * 100).toFixed(0)}%: ${stats.freshCount} fresh, ${stats.staleCount} stale, ${stats.emptyCount} empty, ${stats.errorCount} error, ${stats.criticalCount} critical`,
    data: stats,
  })
}

/** Log data inconsistency (e.g. manual data for auto marketplace) */
export function logInconsistency(
  workspaceId: string,
  marketplace: string,
  detail: string,
): MkLogEntry {
  return logMarketplace('inconsistency', {
    level: 'warn',
    marketplace,
    workspace_id: workspaceId,
    message: detail,
  })
}

/** Log consolidation error */
export function logConsolidationError(
  workspaceId: string,
  error: string,
): MkLogEntry {
  return logMarketplace('consolidation_error', {
    level: 'error',
    workspace_id: workspaceId,
    message: error,
  })
}


/** Log operational alerts (incidents are errors, warnings are warns) */
export function logAlerts(
  workspaceId: string,
  alerts: { code: string; severity: string; marketplace: string; message: string; isIncident: boolean }[],
): void {
  const incidents = alerts.filter(a => a.isIncident)
  const warnings = alerts.filter(a => !a.isIncident && a.severity !== 'ok')

  if (incidents.length > 0) {
    logMarketplace('incidents_detected', {
      level: 'error',
      workspace_id: workspaceId,
      message: `${incidents.length} incident(s): ${incidents.map(a => a.code).join(', ')}`,
      data: { count: incidents.length, codes: incidents.map(a => a.code), marketplaces: incidents.map(a => a.marketplace) },
    })
  }
  if (warnings.length > 0) {
    logMarketplace('warnings_detected', {
      level: 'warn',
      workspace_id: workspaceId,
      message: `${warnings.length} warning(s): ${warnings.map(a => a.code).join(', ')}`,
      data: { count: warnings.length, codes: warnings.map(a => a.code) },
    })
  }
}

/** Log alert escalation */
export function logEscalation(
  workspaceId: string,
  marketplace: string,
  code: string,
  originalSeverity: string,
  finalSeverity: string,
  reason: string,
  recentCount: number,
): MkLogEntry {
  return logMarketplace('alert_escalated', {
    level: 'error',
    marketplace,
    workspace_id: workspaceId,
    message: `ESCALATED ${code}: ${originalSeverity} → ${finalSeverity} — ${reason}`,
    data: { code, originalSeverity, finalSeverity, reason, recentCount },
  })
}

// ── Timing helper ──

/** Measure async operation and return result + duration_ms */
export async function withTiming<T>(fn: () => Promise<T>): Promise<{ result: T; duration_ms: number }> {
  const start = Date.now()
  const result = await fn()
  return { result, duration_ms: Date.now() - start }
}
