// ═══════════════════════════════════════════════════════════════════════
// lib/marketplaces/incident-policy.ts
// ═══════════════════════════════════════════════════════════════════════
// Configurable thresholds, incident counters, and escalation policy.
//
// Three layers:
//   1. THRESHOLDS — configurable freshness/drift/severity limits
//   2. COUNTERS  — track incident frequency per marketplace
//   3. ESCALATION — rules for when to escalate from warn → critical
//
// All thresholds are env-overridable for production tuning:
//   MK_THRESHOLD_AUTO_DAYS=1
//   MK_THRESHOLD_MANUAL_DAYS=7
//   MK_THRESHOLD_CRITICAL_MULTIPLIER=3
//   MK_THRESHOLD_DRIFT_WARN_PCT=15
//   MK_THRESHOLD_DRIFT_CRITICAL_PCT=30
//   MK_ESCALATION_WARN_COUNT=3
//   MK_ESCALATION_WINDOW_HOURS=24
// ═══════════════════════════════════════════════════════════════════════

import type { HealthSeverity } from './health-model'
import type { AlertCode, MarketplaceAlert } from './alerts'

// ── 1. Configurable thresholds ──

export type ThresholdConfig = {
  /** Days before auto-synced data is considered stale (default: 1) */
  autoDays: number
  /** Days before manual data is considered stale (default: 7) */
  manualDays: number
  /** Multiplier: staleness beyond this × threshold is critical (default: 3) */
  criticalMultiplier: number
  /** Revenue drift % that triggers warn alert (default: 15) */
  driftWarnPct: number
  /** Revenue drift % that triggers critical alert (default: 30) */
  driftCriticalPct: number
  /** Number of warn alerts in window before auto-escalation to critical (default: 3) */
  escalationWarnCount: number
  /** Escalation window in hours (default: 24) */
  escalationWindowHours: number
}

function envInt(key: string, fallback: number): number {
  const v = process.env[key]
  if (!v) return fallback
  const n = parseInt(v, 10)
  return isNaN(n) ? fallback : n
}

/** Load thresholds from env vars with sensible defaults */
export function loadThresholds(): ThresholdConfig {
  return {
    autoDays: envInt('MK_THRESHOLD_AUTO_DAYS', 1),
    manualDays: envInt('MK_THRESHOLD_MANUAL_DAYS', 7),
    criticalMultiplier: envInt('MK_THRESHOLD_CRITICAL_MULTIPLIER', 3),
    driftWarnPct: envInt('MK_THRESHOLD_DRIFT_WARN_PCT', 15),
    driftCriticalPct: envInt('MK_THRESHOLD_DRIFT_CRITICAL_PCT', 30),
    escalationWarnCount: envInt('MK_ESCALATION_WARN_COUNT', 3),
    escalationWindowHours: envInt('MK_ESCALATION_WINDOW_HOURS', 24),
  }
}

/** Current thresholds (loaded once, env-overridable) */
export const THRESHOLDS: ThresholdConfig = loadThresholds()

// ── 2. Incident counters ──

export type IncidentRecord = {
  code: AlertCode
  marketplace: string
  severity: HealthSeverity
  timestamp: number // ms
  isIncident: boolean
}

/**
 * In-memory incident counter. In production, this would be backed
 * by Redis or a DB table. Here it tracks the current process lifetime.
 */
const incidentLog: IncidentRecord[] = []

/** Record an alert occurrence */
export function recordIncident(alert: MarketplaceAlert): void {
  incidentLog.push({
    code: alert.code,
    marketplace: alert.marketplace,
    severity: alert.severity,
    timestamp: Date.now(),
    isIncident: alert.isIncident,
  })

  // Prune entries older than 2× escalation window to prevent memory leak
  const cutoff = Date.now() - THRESHOLDS.escalationWindowHours * 60 * 60 * 1000 * 2
  while (incidentLog.length > 0 && incidentLog[0].timestamp < cutoff) {
    incidentLog.shift()
  }
}

/** Count alerts for a marketplace within the escalation window */
export function countRecentAlerts(
  marketplace: string,
  code?: AlertCode,
): number {
  const cutoff = Date.now() - THRESHOLDS.escalationWindowHours * 60 * 60 * 1000
  return incidentLog.filter(r =>
    r.marketplace === marketplace &&
    r.timestamp >= cutoff &&
    (!code || r.code === code)
  ).length
}

/** Count incidents (isIncident=true) across all marketplaces within window */
export function countRecentIncidents(): number {
  const cutoff = Date.now() - THRESHOLDS.escalationWindowHours * 60 * 60 * 1000
  return incidentLog.filter(r => r.isIncident && r.timestamp >= cutoff).length
}

/** Get full incident log (for debugging/testing) */
export function getIncidentLog(): readonly IncidentRecord[] {
  return incidentLog
}

/** Reset counters (for testing) */
export function resetIncidentLog(): void {
  incidentLog.length = 0
}

// ── 3. Escalation policy ──

export type EscalationResult = {
  /** Whether this alert was escalated from a lower severity */
  escalated: boolean
  /** Original severity before escalation */
  originalSeverity: HealthSeverity
  /** Final severity after escalation policy */
  finalSeverity: HealthSeverity
  /** Reason for escalation, or null if not escalated */
  reason: string | null
  /** Number of recent alerts that triggered escalation */
  recentCount: number
}

/**
 * Apply escalation policy to an alert.
 *
 * Rules:
 *   1. If alert is already critical → no escalation needed
 *   2. If marketplace has ≥ escalationWarnCount warns in window → escalate to critical
 *   3. If same alert code repeats ≥ escalationWarnCount times → escalate to critical
 *
 * Returns the escalation result with final severity.
 */
export function applyEscalation(alert: MarketplaceAlert): EscalationResult {
  if (alert.severity === 'critical') {
    return {
      escalated: false,
      originalSeverity: 'critical',
      finalSeverity: 'critical',
      reason: null,
      recentCount: countRecentAlerts(alert.marketplace),
    }
  }

  const recentTotal = countRecentAlerts(alert.marketplace)
  const recentSameCode = countRecentAlerts(alert.marketplace, alert.code)
  const threshold = THRESHOLDS.escalationWarnCount

  // Rule 2: total marketplace alerts exceed threshold
  if (recentTotal >= threshold) {
    return {
      escalated: true,
      originalSeverity: alert.severity,
      finalSeverity: 'critical',
      reason: `${recentTotal} alerts for ${alert.marketplace} in last ${THRESHOLDS.escalationWindowHours}h (threshold: ${threshold})`,
      recentCount: recentTotal,
    }
  }

  // Rule 3: same code repeats
  if (recentSameCode >= threshold) {
    return {
      escalated: true,
      originalSeverity: alert.severity,
      finalSeverity: 'critical',
      reason: `${alert.code} occurred ${recentSameCode} times for ${alert.marketplace} in last ${THRESHOLDS.escalationWindowHours}h`,
      recentCount: recentSameCode,
    }
  }

  return {
    escalated: false,
    originalSeverity: alert.severity,
    finalSeverity: alert.severity,
    reason: null,
    recentCount: recentTotal,
  }
}

/**
 * Process alerts: record in counters + apply escalation + return enriched alerts.
 */
export function processAlerts(
  alerts: MarketplaceAlert[],
): (MarketplaceAlert & { escalation: EscalationResult })[] {
  return alerts.map(alert => {
    recordIncident(alert)
    const escalation = applyEscalation(alert)
    return {
      ...alert,
      severity: escalation.finalSeverity,
      isIncident: alert.isIncident || escalation.escalated,
      escalation,
    }
  })
}
