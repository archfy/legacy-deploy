// ═══════════════════════════════════════════════════════════════════════
// lib/marketplaces/health-model.ts
// ═══════════════════════════════════════════════════════════════════════
// Health assessment for marketplace data.
//
// Answers: "can I trust the numbers on the consolidated dashboard?"
//
// States:
//   fresh  → data updated within threshold
//   stale  → data exists but older than threshold
//   empty  → no data at all
//   error  → sync is failing
//
// Severity tiers (for stale data):
//   'ok'       → fresh
//   'warn'     → stale but within 3x threshold
//   'critical' → stale beyond 3x threshold (30d+ for manual, 3d+ for auto)
// ═══════════════════════════════════════════════════════════════════════

import { SUBDOMAINS, type MarketplaceId, type Subdomain, type DataHealth, type MarketplaceHealth } from './types'
import { MARKETPLACE_REGISTRY } from './marketplace-registry'
import { THRESHOLDS } from './incident-policy'

/** Freshness thresholds in days — derived from configurable THRESHOLDS */
const FRESHNESS_THRESHOLDS: Record<string, number> = {
  auto: THRESHOLDS.autoDays,
  manual: THRESHOLDS.manualDays,
  computed: 0,
}

/** Critical multiplier — derived from configurable THRESHOLDS */
const CRITICAL_MULTIPLIER = THRESHOLDS.criticalMultiplier

export type HealthSeverity = 'ok' | 'warn' | 'critical'

/**
 * Assess health of a single subdomain.
 */
export function assessSubdomainHealth(
  mode: string,
  lastUpdate: string | null,
  hasData: boolean,
  syncError = false,
): DataHealth {
  if (mode === 'none') return 'empty'
  if (syncError) return 'error'
  if (!hasData || !lastUpdate) return 'empty'

  const threshold = FRESHNESS_THRESHOLDS[mode] ?? 7
  const daysSince = (Date.now() - new Date(lastUpdate).getTime()) / (1000 * 60 * 60 * 24)

  return daysSince <= threshold ? 'fresh' : 'stale'
}

/**
 * Compute severity for a stale subdomain.
 * warn = stale but within CRITICAL_MULTIPLIER × threshold
 * critical = stale beyond that (e.g. 30d+ for manual, 3d+ for auto)
 */
export function assessSeverity(
  mode: string,
  lastUpdate: string | null,
  hasData: boolean,
  syncError = false,
): HealthSeverity {
  const health = assessSubdomainHealth(mode, lastUpdate, hasData, syncError)
  if (health === 'fresh') return 'ok'
  if (health === 'error') return 'critical'
  if (health === 'empty') return 'warn'

  // stale — check if critical
  if (!lastUpdate) return 'warn'
  const threshold = FRESHNESS_THRESHOLDS[mode] ?? 7
  const daysSince = (Date.now() - new Date(lastUpdate).getTime()) / (1000 * 60 * 60 * 24)
  return daysSince > threshold * CRITICAL_MULTIPLIER ? 'critical' : 'warn'
}

/**
 * Compute overall health for a marketplace.
 */
export function computeMarketplaceHealth(
  marketplaceId: MarketplaceId,
  subdomainData: Partial<Record<Subdomain, {
    lastUpdate: string | null
    hasData: boolean
    syncError?: boolean
  }>>,
): MarketplaceHealth {
  const entry = MARKETPLACE_REGISTRY[marketplaceId]
  const subdomainHealths: Partial<Record<Subdomain, DataHealth>> = {}
  let filledCount = 0
  let assessedCount = 0
  let worstSeverity: HealthSeverity = 'ok'

  for (const subdomain of SUBDOMAINS) {
    const mode = entry.capabilities[subdomain]
    if (mode === 'none' || mode === 'computed') continue
    if (!(subdomain in subdomainData)) continue

    assessedCount++
    const data = subdomainData[subdomain]
    const health = assessSubdomainHealth(
      mode,
      data?.lastUpdate ?? null,
      data?.hasData ?? false,
      data?.syncError ?? false,
    )
    subdomainHealths[subdomain] = health
    if (health === 'fresh') filledCount++

    // Track worst severity
    const sev = assessSeverity(mode, data?.lastUpdate ?? null, data?.hasData ?? false, data?.syncError ?? false)
    if (sev === 'critical') worstSeverity = 'critical'
    else if (sev === 'warn' && worstSeverity === 'ok') worstSeverity = 'warn'
  }

  const completeness = assessedCount > 0 ? filledCount / assessedCount : 0

  let lastSync: string | null = null
  for (const data of Object.values(subdomainData)) {
    if (data?.lastUpdate && (!lastSync || data.lastUpdate > lastSync)) {
      lastSync = data.lastUpdate
    }
  }

  const staleDays = lastSync
    ? Math.floor((Date.now() - new Date(lastSync).getTime()) / (1000 * 60 * 60 * 24))
    : -1

  const healthValues = Object.values(subdomainHealths)
  let overallStatus: DataHealth = 'fresh'
  if (healthValues.some((h) => h === 'error')) overallStatus = 'error'
  else if (healthValues.some((h) => h === 'empty')) overallStatus = 'empty'
  else if (healthValues.some((h) => h === 'stale')) overallStatus = 'stale'
  else if (healthValues.length === 0) overallStatus = 'empty'

  return {
    marketplace: marketplaceId,
    status: overallStatus,
    severity: worstSeverity,
    lastSync,
    staleDays,
    completeness,
    subdomains: subdomainHealths,
  }
}

/**
 * Detect divergence between auto revenue and manual entry for the same marketplace.
 * Returns null if no divergence or if comparison isn't applicable.
 */
export function detectAutoManualDrift(
  autoRevenue: number,
  manualRevenue: number,
  marketplace: string,
): { driftPercent: number; severity: HealthSeverity; message: string } | null {
  if (autoRevenue === 0 && manualRevenue === 0) return null
  if (autoRevenue === 0 || manualRevenue === 0) return null // one source missing, not drift

  const diff = Math.abs(autoRevenue - manualRevenue)
  const base = Math.max(autoRevenue, manualRevenue)
  const driftPercent = (diff / base) * 100

  if (driftPercent < 5) return null // < 5% is normal variance

  const severity: HealthSeverity = driftPercent > THRESHOLDS.driftCriticalPct ? 'critical' : driftPercent > THRESHOLDS.driftWarnPct ? 'warn' : 'ok'
  return {
    driftPercent,
    severity,
    message: `${marketplace}: auto R$${autoRevenue.toFixed(0)} vs manual R$${manualRevenue.toFixed(0)} — ${driftPercent.toFixed(1)}% drift`,
  }
}
