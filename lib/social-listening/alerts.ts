// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/alerts.ts
// Alerts service — list, resolve, rules management.
// Transplanted from: social-listening.service.ts (getAlerts, markAlertRead, etc.)
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'
import { logSocial } from './observability'

export async function listAlerts(
  workspaceId: string,
  params: { status?: string; severity?: string; limit?: number },
) {
  const [alertsResult, unreadResult] = await Promise.all([
    db.fetchAlerts(workspaceId, params),
    db.countUnreadAlerts(workspaceId),
  ])

  logSocial('alert_list_fetched', {
    workspace_id: workspaceId,
    data: { count: (alertsResult.data as unknown[] | null)?.length ?? 0, unread: unreadResult.count },
  })

  return {
    alerts: alertsResult.data ?? [],
    unread_count: unreadResult.count,
    error: alertsResult.error,
  }
}

export async function markAlertRead(alertId: string, workspaceId: string) {
  await db.updateAlertStatus(alertId, workspaceId, 'read')
  logSocial('alert_resolved', { workspace_id: workspaceId, data: { id: alertId, action: 'read' } })
  return { read: true }
}

export async function markAllAlertsRead(workspaceId: string) {
  await db.markAllAlertsRead(workspaceId)
  logSocial('alert_resolved', { workspace_id: workspaceId, data: { action: 'mark_all_read' } })
  return { read: true }
}

export async function dismissAlert(alertId: string, workspaceId: string) {
  await db.updateAlertStatus(alertId, workspaceId, 'dismissed')
  logSocial('alert_resolved', { workspace_id: workspaceId, data: { id: alertId, action: 'dismissed' } })
  return { dismissed: true }
}

export async function triggerAlert(
  workspaceId: string,
  ruleId: string | null,
  severity: string,
  title: string,
  body: string,
  data: Record<string, unknown>,
) {
  const result = await db.createAlert(workspaceId, ruleId, severity, title, body, data)
  logSocial('alert_triggered', {
    workspace_id: workspaceId,
    data: { severity, title, ruleId },
  })
  return result
}

// ── Alert Rules ──

export async function listAlertRules(workspaceId: string) {
  return db.fetchAlertRules(workspaceId)
}

export async function createAlertRule(
  workspaceId: string,
  name: string,
  ruleType: string,
  config: Record<string, unknown>,
  createdBy?: string,
) {
  const result = await db.createAlertRule(workspaceId, name, ruleType, config, createdBy)
  logSocial('alert_rule_created', { workspace_id: workspaceId, data: { name, ruleType } })
  return result
}

export async function toggleAlertRule(ruleId: string, workspaceId: string, isActive: boolean) {
  await db.toggleAlertRule(ruleId, workspaceId, isActive)
  return { toggled: true, is_active: isActive }
}

export async function deleteAlertRule(ruleId: string, workspaceId: string) {
  await db.deleteAlertRule(ruleId, workspaceId)
  logSocial('alert_rule_deleted', { workspace_id: workspaceId, data: { ruleId } })
  return { deleted: true }
}
