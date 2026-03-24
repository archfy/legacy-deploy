// ═══════════════════════════════════════════════════════════════════════
// lib/performance/dependencies.ts
// Dependency readiness model for Performance Intelligence.
// Each external dependency has an explicit state — no implicit inference.
// ═══════════════════════════════════════════════════════════════════════

import { env } from '@/lib/env'

export type DependencyState =
  | 'ready'
  | 'degraded'
  | 'unavailable'
  | 'not_configured'
  | 'unauthorized'
  | 'stale'

export type DependencyName =
  | 'supabase_metrics_rpc'
  | 'supabase_ads_metrics'
  | 'supabase_yampi_metrics'
  | 'supabase_yampi_orders'
  | 'anthropic_report'
  | 'ga4_attribution'
  | 'workspace_integrations'

export type DependencyEntry = {
  name: DependencyName
  state: DependencyState
  lastCheckedAt: number | null
  error?: string
}

export type PerfDependencySnapshot = Record<DependencyName, DependencyEntry>

export function createPerfDependencySnapshot(): PerfDependencySnapshot {
  const names: DependencyName[] = [
    'supabase_metrics_rpc', 'supabase_ads_metrics', 'supabase_yampi_metrics',
    'supabase_yampi_orders', 'anthropic_report', 'ga4_attribution', 'workspace_integrations',
  ]
  const snap = {} as PerfDependencySnapshot
  for (const n of names) snap[n] = { name: n, state: 'ready', lastCheckedAt: null }
  return snap
}

export function checkAnthropicReady(): DependencyEntry {
  const configured = !!env.ANTHROPIC_API_KEY
  return {
    name: 'anthropic_report',
    state: configured ? 'ready' : 'not_configured',
    lastCheckedAt: Date.now(),
    ...(!configured ? { error: 'ANTHROPIC_API_KEY not set' } : {}),
  }
}

export function checkGa4Ready(integration: { has_ga4?: boolean; access_token?: string | null; propertyId?: string | null } | null): DependencyEntry {
  if (!integration) return { name: 'ga4_attribution', state: 'not_configured', lastCheckedAt: Date.now(), error: 'No GA4 integration found' }
  if (!integration.has_ga4) return { name: 'ga4_attribution', state: 'not_configured', lastCheckedAt: Date.now(), error: 'GA4 not enabled' }
  if (!integration.access_token) return { name: 'ga4_attribution', state: 'unauthorized', lastCheckedAt: Date.now(), error: 'GA4 access token missing' }
  return { name: 'ga4_attribution', state: 'ready', lastCheckedAt: Date.now() }
}

// ── Flow readiness checks ────────────────────────────────────────────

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
  return {
    flow,
    canProceed: blockers.length === 0,
    degraded: warnings.length > 0,
    blockers,
    warnings,
  }
}
