// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/operational-alerts.ts
// Operational alert codes for the social listening block.
// Equivalent to Block 2's MK-STALE-001, MK-DRIFT-001, etc.
// ═══════════════════════════════════════════════════════════════════════

import type { SocialDataHealth } from './health-model'

export type OperationalAlertCode =
  | 'SL-STALE-001'    // Data stale (>24h without scan)
  | 'SL-STALE-002'    // Data critical (>72h without scan)
  | 'SL-SCAN-001'     // Last scan failed
  | 'SL-SCAN-002'     // Last scan partial (some errors)
  | 'SL-EMPTY-001'    // No active watchlists
  | 'SL-EMPTY-002'    // Active watchlists but 0 mentions in 24h
  | 'SL-CONN-001'     // Connector not ready
  | 'SL-DEDUP-001'    // Dedup rate abnormally high (>90% skipped)

export type OperationalAlert = {
  code: OperationalAlertCode
  severity: 'warning' | 'critical'
  title: string
  message: string
  data: Record<string, unknown>
}

/**
 * Evaluate operational alerts from health data.
 * Returns list of active alerts (empty = healthy).
 */
export function evaluateOperationalAlerts(health: SocialDataHealth): OperationalAlert[] {
  const alerts: OperationalAlert[] = []

  // SL-STALE-001: Stale data
  if (health.freshness === 'stale' && health.hours_since_scan != null) {
    alerts.push({
      code: 'SL-STALE-001',
      severity: 'warning',
      title: 'Dados de social listening desatualizados',
      message: `Último scan foi há ${Math.round(health.hours_since_scan)}h. Recomendado executar scan.`,
      data: { hours_since_scan: health.hours_since_scan },
    })
  }

  // SL-STALE-002: Critical data
  if (health.freshness === 'critical' && health.hours_since_scan != null) {
    alerts.push({
      code: 'SL-STALE-002',
      severity: 'critical',
      title: 'Dados de social listening críticos',
      message: `Último scan foi há ${Math.round(health.hours_since_scan)}h. Execute scan imediatamente.`,
      data: { hours_since_scan: health.hours_since_scan },
    })
  }

  // SL-SCAN-001: Last scan failed
  if (health.last_scan_status === 'failed') {
    alerts.push({
      code: 'SL-SCAN-001',
      severity: 'critical',
      title: 'Último scan falhou',
      message: 'O último scan de social listening falhou completamente. Verifique o conector e tente novamente.',
      data: { last_scan_status: health.last_scan_status },
    })
  }

  // SL-SCAN-002: Last scan partial
  if (health.last_scan_status === 'partial') {
    alerts.push({
      code: 'SL-SCAN-002',
      severity: 'warning',
      title: 'Último scan parcial',
      message: 'O último scan completou com alguns erros. Dados podem estar incompletos.',
      data: { last_scan_status: health.last_scan_status },
    })
  }

  // SL-EMPTY-001: No active watchlists
  if (health.active_watchlists === 0) {
    alerts.push({
      code: 'SL-EMPTY-001',
      severity: 'warning',
      title: 'Nenhuma watchlist ativa',
      message: 'Configure pelo menos uma watchlist para monitorar menções.',
      data: { active_watchlists: 0 },
    })
  }

  // SL-EMPTY-002: Watchlists active but 0 mentions
  if (health.active_watchlists > 0 && health.mentions_last_24h === 0 && health.freshness !== 'unknown') {
    alerts.push({
      code: 'SL-EMPTY-002',
      severity: 'warning',
      title: 'Nenhuma menção nas últimas 24h',
      message: 'Watchlists ativas mas sem menções recentes. Verifique keywords e conectores.',
      data: { active_watchlists: health.active_watchlists, mentions_last_24h: 0 },
    })
  }

  // SL-CONN-001: Connector not ready
  if (health.connector_ready === false) {
    alerts.push({
      code: 'SL-CONN-001',
      severity: 'critical',
      title: 'Conector social não está pronto',
      message: 'A integração do provedor social não está ativa ou tem problemas de credenciais. Verifique em Integrações.',
      data: { connector_ready: false, platform: health.platform },
    })
  }

  // SL-DEDUP-001: Dedup rate abnormally high (>90% skipped)
  if (health.dedup_hit_rate != null && health.dedup_hit_rate > 0.9) {
    alerts.push({
      code: 'SL-DEDUP-001',
      severity: 'warning',
      title: 'Taxa de dedup anormalmente alta',
      message: `${Math.round(health.dedup_hit_rate * 100)}% das menções escaneadas já existiam. O scan pode estar reprocessando dados antigos.`,
      data: { dedup_hit_rate: health.dedup_hit_rate },
    })
  }

  return alerts
}

/** All operational alert codes */
export const ALL_OPERATIONAL_CODES: OperationalAlertCode[] = [
  'SL-STALE-001', 'SL-STALE-002',
  'SL-SCAN-001', 'SL-SCAN-002',
  'SL-EMPTY-001', 'SL-EMPTY-002',
  'SL-CONN-001', 'SL-DEDUP-001',
]
