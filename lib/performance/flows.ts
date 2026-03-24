// ═══════════════════════════════════════════════════════════════════════
// lib/performance/flows.ts
// Per-flow dependency snapshots for Performance Intelligence.
// Each flow declares its required + optional dependencies, and the
// snapshot resolves canProceed / degraded / blockers / warnings.
// ═══════════════════════════════════════════════════════════════════════

import { type DependencyEntry, type FlowReadiness, checkFlowReadiness, checkAnthropicReady, checkGa4Ready } from './dependencies'
import type { Integration } from './dashboard'

// ── Helpers to build entries from runtime data ───────────────────────

function integrationsDep(integrations: Integration[]): DependencyEntry {
  if (integrations.length === 0) return { name: 'workspace_integrations', state: 'not_configured', lastCheckedAt: Date.now(), error: 'No integrations found' }
  return { name: 'workspace_integrations', state: 'ready', lastCheckedAt: Date.now() }
}

function supabaseRpcDep(fetchFailed: boolean): DependencyEntry {
  return { name: 'supabase_metrics_rpc', state: fetchFailed ? 'unavailable' : 'ready', lastCheckedAt: Date.now(), ...(fetchFailed ? { error: 'Metrics RPC failed' } : {}) }
}

function ga4Dep(integrations: Integration[]): DependencyEntry {
  const ga4Int = integrations.find(i => i.has_ga4)
  return checkGa4Ready(ga4Int ? { has_ga4: true, access_token: 'present', propertyId: 'present' } : null)
}

// ── Flow snapshots ───────────────────────────────────────────────────

export type FlowName =
  | 'load_performance_dashboard'
  | 'load_metrics_dashboard'
  | 'generate_report'
  | 'sync_ga4'

export function snapshotLoadPerformanceDashboard(opts: { integrations: Integration[]; fetchFailed: boolean }): FlowReadiness {
  return checkFlowReadiness('load_performance_dashboard', [
    integrationsDep(opts.integrations),
    supabaseRpcDep(opts.fetchFailed),
  ], [
    ga4Dep(opts.integrations),
  ])
}

export function snapshotGenerateReport(opts: {
  hasData: boolean
  hasSpendOrRevenue: boolean
  anthropicLastFailed: boolean
}): FlowReadiness {
  const anthropic = checkAnthropicReady()
  // If last call returned fallback, mark degraded regardless of config state
  if (opts.anthropicLastFailed) {
    anthropic.state = 'degraded'
    anthropic.error = 'Last report call returned fallback'
  }
  const dataReady: DependencyEntry = {
    name: 'supabase_metrics_rpc',
    state: opts.hasData && opts.hasSpendOrRevenue ? 'ready' : 'unavailable',
    lastCheckedAt: Date.now(),
    ...(!opts.hasData ? { error: 'No metrics data loaded' } : {}),
    ...(!opts.hasSpendOrRevenue ? { error: 'No spend/revenue data' } : {}),
  }
  return checkFlowReadiness('generate_report', [dataReady], [anthropic])
}

export function snapshotSyncGa4(opts: { integrations: Integration[]; alreadySynced: boolean }): FlowReadiness {
  const ga4 = ga4Dep(opts.integrations)
  if (opts.alreadySynced) {
    ga4.state = 'stale'
    ga4.error = 'Already synced this session'
  }
  return checkFlowReadiness('sync_ga4', [ga4])
}
