// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/health-model.ts
// Data health model for social listening — freshness, stale detection.
// Equivalent to Block 2's health-model.ts.
// ═══════════════════════════════════════════════════════════════════════

export type DataFreshness = 'fresh' | 'stale' | 'critical' | 'unknown'
export type ScanHealthSeverity = 'ok' | 'warning' | 'critical' | 'unknown'

export type SocialDataHealth = {
  workspace_id: string
  platform: string
  freshness: DataFreshness
  severity: ScanHealthSeverity
  last_scan_at: string | null
  last_scan_status: string | null
  hours_since_scan: number | null
  mentions_last_24h: number
  active_watchlists: number
  connector_ready: boolean
  dedup_hit_rate: number | null
  details: string
}

// Configurable thresholds via env vars
const FRESH_HOURS = parseInt(process.env.SL_THRESHOLD_FRESH_HOURS ?? '6', 10)
const STALE_HOURS = parseInt(process.env.SL_THRESHOLD_STALE_HOURS ?? '24', 10)
const CRITICAL_HOURS = parseInt(process.env.SL_THRESHOLD_CRITICAL_HOURS ?? '72', 10)

/**
 * Assess freshness of social data based on last scan time.
 */
export function assessFreshness(lastScanAt: string | null): { freshness: DataFreshness; hours: number | null } {
  if (!lastScanAt) return { freshness: 'unknown', hours: null }
  const hours = (Date.now() - new Date(lastScanAt).getTime()) / 3600000
  if (hours <= FRESH_HOURS) return { freshness: 'fresh', hours }
  if (hours <= CRITICAL_HOURS) return { freshness: 'stale', hours }
  return { freshness: 'critical', hours }
}

/**
 * Assess overall severity from freshness + scan status.
 */
export function assessSeverity(freshness: DataFreshness, scanStatus: string | null): ScanHealthSeverity {
  if (freshness === 'unknown') return 'unknown'
  if (freshness === 'critical') return 'critical'
  if (freshness === 'stale') return 'warning'
  if (scanStatus === 'partial') return 'warning'
  if (scanStatus === 'failed') return 'critical'
  return 'ok'
}

/**
 * Compute overall health for a workspace's social listening data.
 */
export function computeSocialHealth(params: {
  workspace_id: string
  platform: string
  last_scan_at: string | null
  last_scan_status: string | null
  mentions_last_24h: number
  active_watchlists: number
  connector_ready?: boolean
  dedup_hit_rate?: number | null
}): SocialDataHealth {
  const { freshness, hours } = assessFreshness(params.last_scan_at)
  const severity = assessSeverity(freshness, params.last_scan_status)

  let details = ''
  if (freshness === 'unknown') details = 'Nenhum scan realizado ainda.'
  else if (freshness === 'fresh') details = `Dados atualizados (${Math.round(hours!)}h atrás).`
  else if (freshness === 'stale') details = `Dados desatualizados (${Math.round(hours!)}h sem scan). Considere executar scan.`
  else details = `Dados críticos (${Math.round(hours!)}h sem scan). Execute scan imediatamente.`

  if (params.active_watchlists === 0) {
    details = 'Nenhuma watchlist ativa. Configure pelo menos uma.'
  }

  return {
    workspace_id: params.workspace_id,
    platform: params.platform,
    freshness,
    severity,
    last_scan_at: params.last_scan_at,
    last_scan_status: params.last_scan_status,
    hours_since_scan: hours,
    mentions_last_24h: params.mentions_last_24h,
    active_watchlists: params.active_watchlists,
    connector_ready: params.connector_ready ?? true,
    dedup_hit_rate: params.dedup_hit_rate ?? null,
    details,
  }
}

export const THRESHOLDS = { FRESH_HOURS, STALE_HOURS, CRITICAL_HOURS }
