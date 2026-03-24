// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/incident-policy.ts
// Incident recording + escalation for SL-* operational alerts.
// Equivalent to Block 2's incident-policy.ts.
//
// Flow: operational alert fires → recordIncident → check escalation →
//       if threshold met → escalate severity
// ═══════════════════════════════════════════════════════════════════════

import { recordIncident, countIncidentsByCode } from './db'
import { logSocial } from './observability'
import type { OperationalAlert } from './operational-alerts'

// Escalation thresholds (configurable via env)
const ESCALATION_WARN_COUNT = parseInt(process.env.SL_ESCALATION_WARN_COUNT ?? '3', 10)
const ESCALATION_WINDOW_HOURS = parseInt(process.env.SL_ESCALATION_WINDOW_HOURS ?? '24', 10)

export type EscalationResult = {
  recorded: number
  escalated: number
  alerts: OperationalAlert[]
}

/**
 * Process operational alerts: record as incidents, check for escalation.
 * If the same alert code fires N times in WINDOW hours → escalate severity.
 */
export async function processOperationalAlerts(
  workspaceId: string,
  alerts: OperationalAlert[],
): Promise<EscalationResult> {
  let recorded = 0
  let escalated = 0
  const enrichedAlerts: OperationalAlert[] = []

  for (const alert of alerts) {
    // Record incident
    try {
      await recordIncident({
        workspace_id: workspaceId,
        alert_code: alert.code,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        data: alert.data,
      })
      recorded++
    } catch (err) {
      logSocial('incident_record_error', {
        level: 'error',
        workspace_id: workspaceId,
        message: `Failed to record incident ${alert.code}: ${err instanceof Error ? err.message : String(err)}`,
      })
    }

    // Check escalation: if warning has fired N+ times in window → escalate to critical
    if (alert.severity === 'warning') {
      try {
        const { data } = await countIncidentsByCode(workspaceId, alert.code, ESCALATION_WINDOW_HOURS)
        const count = Array.isArray(data) ? data.length : ((data as unknown as { count?: number })?.count ?? 0)

        if (count >= ESCALATION_WARN_COUNT) {
          const escalatedAlert: OperationalAlert = {
            ...alert,
            severity: 'critical',
            title: `[ESCALADO] ${alert.title}`,
            message: `${alert.message} (${count} ocorrências em ${ESCALATION_WINDOW_HOURS}h)`,
          }
          enrichedAlerts.push(escalatedAlert)
          escalated++

          logSocial('alert_escalated', {
            level: 'error',
            workspace_id: workspaceId,
            data: { code: alert.code, count, window_hours: ESCALATION_WINDOW_HOURS },
          })
          continue
        }
      } catch {
        // escalation check failed, use original alert
      }
    }

    enrichedAlerts.push(alert)
  }

  return { recorded, escalated, alerts: enrichedAlerts }
}

export const ESCALATION_CONFIG = {
  ESCALATION_WARN_COUNT,
  ESCALATION_WINDOW_HOURS,
}
