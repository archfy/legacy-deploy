// ═══════════════════════════════════════════════════════════════════════
// lib/marketplaces/alerts.ts
// ═══════════════════════════════════════════════════════════════════════
// Operational alert system for marketplace health.
//
// Converts health assessments into actionable alerts with:
//   - Alert codes (MK-STALE-001, MK-DRIFT-001, etc.)
//   - Severity tiers (info, warn, critical)
//   - Recommended actions
//   - First-class incident classification
//
// Consumed by: consolidated route (produces alerts in response),
//              cron jobs (future), dashboard (displays to user).
// ═══════════════════════════════════════════════════════════════════════

import type { MarketplaceHealth } from './types'
import type { HealthSeverity } from './health-model'
import { THRESHOLDS } from './incident-policy'

export type AlertCode =
  | 'MK-STALE-001'      // Prolonged stale data (> threshold)
  | 'MK-STALE-002'      // Critical stale data (> 3x threshold)
  | 'MK-DRIFT-001'      // Auto/manual revenue drift detected
  | 'MK-DRIFT-002'      // Critical auto/manual drift (> 30%)
  | 'MK-SYNC-001'       // Sync error on auto marketplace
  | 'MK-EMPTY-001'      // Manual marketplace with zero data
  | 'MK-INCONSIST-001'  // Auto/manual data inconsistency

export type MarketplaceAlert = {
  code: AlertCode
  severity: HealthSeverity
  marketplace: string
  message: string
  action: string
  isIncident: boolean   // true = needs human intervention
  data?: Record<string, unknown>
}

/**
 * Evaluate a marketplace's health and produce alerts.
 * Returns empty array if everything is healthy.
 */
export function evaluateAlerts(health: MarketplaceHealth): MarketplaceAlert[] {
  const alerts: MarketplaceAlert[] = []
  const mk = health.marketplace

  // Sync error → incident
  if (health.status === 'error') {
    alerts.push({
      code: 'MK-SYNC-001',
      severity: 'critical',
      marketplace: mk,
      message: `Sincronização falhou para ${mk}. Dados não estão sendo atualizados.`,
      action: 'Verificar credenciais de integração e status da API do marketplace.',
      isIncident: true,
    })
  }

  // Critical stale (> 3x threshold)
  if (health.severity === 'critical' && health.status === 'stale') {
    alerts.push({
      code: 'MK-STALE-002',
      severity: 'critical',
      marketplace: mk,
      message: `Dados de ${mk} estão ${health.staleDays}d desatualizados — nível crítico.`,
      action: 'Sincronizar imediatamente. Se manual, lançar dados atuais.',
      isIncident: true,
      data: { staleDays: health.staleDays },
    })
  }

  // Warn stale (> threshold but < 3x)
  if (health.severity === 'warn' && health.status === 'stale') {
    alerts.push({
      code: 'MK-STALE-001',
      severity: 'warn',
      marketplace: mk,
      message: `Dados de ${mk} estão ${health.staleDays}d desatualizados.`,
      action: 'Sincronizar dados ou lançar manualmente.',
      isIncident: false,
      data: { staleDays: health.staleDays },
    })
  }

  // Empty manual marketplace
  if (health.status === 'empty' && health.completeness === 0) {
    alerts.push({
      code: 'MK-EMPTY-001',
      severity: 'warn',
      marketplace: mk,
      message: `${mk} não tem dados lançados. Não aparece no consolidado.`,
      action: 'Lançar dados manuais para incluir no consolidado.',
      isIncident: false,
    })
  }

  return alerts
}

/**
 * Evaluate drift between auto and manual as alert.
 */
export function evaluateDriftAlert(
  marketplace: string,
  driftPercent: number,
  autoRevenue: number,
  manualRevenue: number,
): MarketplaceAlert | null {
  if (driftPercent < 5) return null

  if (driftPercent > THRESHOLDS.driftCriticalPct) {
    return {
      code: 'MK-DRIFT-002',
      severity: 'critical',
      marketplace,
      message: `Divergência crítica em ${marketplace}: auto R$${autoRevenue.toFixed(0)} vs manual R$${manualRevenue.toFixed(0)} (${driftPercent.toFixed(1)}%).`,
      action: 'Verificar se há lançamento manual duplicado ou incorreto. Conferir com dados do marketplace.',
      isIncident: true,
      data: { driftPercent, autoRevenue, manualRevenue },
    }
  }

  return {
    code: 'MK-DRIFT-001',
    severity: 'warn',
    marketplace,
    message: `Divergência em ${marketplace}: auto R$${autoRevenue.toFixed(0)} vs manual R$${manualRevenue.toFixed(0)} (${driftPercent.toFixed(1)}%).`,
    action: 'Revisar lançamentos manuais para este período.',
    isIncident: false,
    data: { driftPercent, autoRevenue, manualRevenue },
  }
}

/**
 * Aggregate alerts across all marketplaces.
 * Returns sorted by severity (critical first).
 */
export function aggregateAlerts(
  healthEntries: MarketplaceHealth[],
  drifts?: { marketplace: string; driftPercent: number; autoRevenue: number; manualRevenue: number }[],
): MarketplaceAlert[] {
  const all: MarketplaceAlert[] = []

  for (const h of healthEntries) {
    all.push(...evaluateAlerts(h))
  }

  for (const d of drifts ?? []) {
    const alert = evaluateDriftAlert(d.marketplace, d.driftPercent, d.autoRevenue, d.manualRevenue)
    if (alert) all.push(alert)
  }

  // Sort: critical first, then warn, then ok
  const order: Record<string, number> = { critical: 0, warn: 1, ok: 2 }
  return all.sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9))
}
