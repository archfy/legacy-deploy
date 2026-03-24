// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/alert-evaluator.ts
// Alert rule evaluation — separated from engine for clean I/O boundary.
// Each rule is isolated: one failing rule does NOT cancel the rest.
// ═══════════════════════════════════════════════════════════════════════

import { fetchActiveAlertRules, countMentionsSince } from './db'
import { logSocial } from './observability'
import * as alertsService from './alerts'

/**
 * Evaluate all active alert rules for a workspace.
 * Each rule is evaluated in isolation — a failing rule logs an error
 * and continues to the next rule.
 * Returns count of alerts triggered.
 */
export async function evaluateAlertRules(workspaceId: string): Promise<number> {
  const { data: rules } = await fetchActiveAlertRules(workspaceId)
  if (!rules || (rules as unknown[]).length === 0) return 0

  let created = 0
  const now = new Date()
  const oneDayAgo = new Date(now.getTime() - 86400000).toISOString()

  for (const rule of rules as Array<Record<string, unknown>>) {
    try {
      const triggered = await evaluateSingleRule(rule, workspaceId, now, oneDayAgo)
      if (triggered) created++
    } catch (err) {
      logSocial('alert_rule_error', {
        level: 'error',
        workspace_id: workspaceId,
        message: `Rule ${rule.id} (${rule.rule_type}) failed: ${err instanceof Error ? err.message : String(err)}`,
        data: { rule_id: rule.id, rule_type: rule.rule_type },
      })
      // Continue to next rule — isolation guarantee
    }
  }

  return created
}

/**
 * Evaluate a single alert rule. Throws on error (caller catches).
 */
async function evaluateSingleRule(
  rule: Record<string, unknown>,
  workspaceId: string,
  now: Date,
  oneDayAgo: string,
): Promise<boolean> {
  const config = (typeof rule.config_json === 'object' ? rule.config_json : {}) as Record<string, unknown>
  const ruleType = String(rule.rule_type ?? '')

  if (ruleType === 'negative_sentiment') {
    const threshold = (config.threshold as number) ?? 5
    const { data: negResult } = await countMentionsSince(workspaceId, oneDayAgo, { sentiment: 'negative' })
    const count = Array.isArray(negResult) ? negResult.length : ((negResult as unknown as { count?: number })?.count ?? 0)
    if (count >= threshold) {
      await alertsService.triggerAlert(workspaceId, String(rule.id), 'critical',
        `Sentimento negativo elevado: ${count} menções negativas`,
        `Foram detectadas ${count} menções negativas nas últimas 24h (limite: ${threshold}).`,
        { negative_count: count, threshold }
      )
      return true
    }
  }

  if (ruleType === 'mention_spike') {
    const threshold = (config.threshold as number) ?? 10
    const windowHours = (config.window_hours as number) ?? 1
    const since = new Date(now.getTime() - windowHours * 3600000).toISOString()
    const { data: recentResult } = await countMentionsSince(workspaceId, since)
    const count = Array.isArray(recentResult) ? recentResult.length : ((recentResult as unknown as { count?: number })?.count ?? 0)
    if (count >= threshold) {
      await alertsService.triggerAlert(workspaceId, String(rule.id), 'warning',
        `Pico de menções: ${count} em ${windowHours}h`,
        `Volume de menções excedeu o limite de ${threshold} no período.`,
        { count, threshold, window_hours: windowHours }
      )
      return true
    }
  }

  return false
}
