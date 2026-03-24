// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/dependencies.ts
// Dependency readiness model for Influencers Ops.
// ═══════════════════════════════════════════════════════════════════════

export type DependencyState =
  | 'ready'
  | 'degraded'
  | 'unavailable'
  | 'not_configured'
  | 'unauthorized'
  | 'stale'

export type InfDependencyName =
  | 'yampi_coupon_api'
  | 'yampi_orders_data'
  | 'ga4_attribution'
  | 'workspace_integrations'

export type DependencyEntry = {
  name: InfDependencyName
  state: DependencyState
  lastCheckedAt: number | null
  error?: string
}

export type InfDependencySnapshot = Record<InfDependencyName, DependencyEntry>

export function createInfDependencySnapshot(): InfDependencySnapshot {
  const names: InfDependencyName[] = ['yampi_coupon_api', 'yampi_orders_data', 'ga4_attribution', 'workspace_integrations']
  const snap = {} as InfDependencySnapshot
  for (const n of names) snap[n] = { name: n, state: 'ready', lastCheckedAt: null }
  return snap
}

export function checkYampiReady(alias: string | null, connected: boolean): DependencyEntry {
  if (!connected) return { name: 'yampi_coupon_api', state: 'not_configured', lastCheckedAt: Date.now(), error: 'Yampi integration not connected' }
  if (!alias) return { name: 'yampi_coupon_api', state: 'unavailable', lastCheckedAt: Date.now(), error: 'Yampi alias not resolved' }
  return { name: 'yampi_coupon_api', state: 'ready', lastCheckedAt: Date.now() }
}

export function checkYampiOrdersReady(connected: boolean): DependencyEntry {
  if (!connected) return { name: 'yampi_orders_data', state: 'not_configured', lastCheckedAt: Date.now(), error: 'Yampi not connected for orders' }
  return { name: 'yampi_orders_data', state: 'ready', lastCheckedAt: Date.now() }
}

export function checkInfGa4Ready(hasGa4: boolean, hasToken: boolean): DependencyEntry {
  if (!hasGa4) return { name: 'ga4_attribution', state: 'not_configured', lastCheckedAt: Date.now(), error: 'GA4 not enabled' }
  if (!hasToken) return { name: 'ga4_attribution', state: 'unauthorized', lastCheckedAt: Date.now(), error: 'GA4 token missing' }
  return { name: 'ga4_attribution', state: 'ready', lastCheckedAt: Date.now() }
}

// ── Flow readiness ───────────────────────────────────────────────────

export type FlowReadiness = {
  flow: string
  canProceed: boolean
  degraded: boolean
  blockers: DependencyEntry[]
  warnings: DependencyEntry[]
}

export function checkFlowReadiness(flow: string, required: DependencyEntry[], optional: DependencyEntry[] = []): FlowReadiness {
  const blockers = required.filter(d => d.state === 'unavailable' || d.state === 'not_configured' || d.state === 'unauthorized')
  const warnings = [...required, ...optional].filter(d => d.state === 'degraded' || d.state === 'stale')
  return { flow, canProceed: blockers.length === 0, degraded: warnings.length > 0, blockers, warnings }
}
