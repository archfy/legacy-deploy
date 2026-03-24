// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/flows.ts
// Per-flow dependency snapshots for Influencers Ops.
// ═══════════════════════════════════════════════════════════════════════

import { type DependencyEntry, type FlowReadiness, checkFlowReadiness, checkYampiReady, checkYampiOrdersReady, checkInfGa4Ready } from './dependencies'

export type InfFlowName =
  | 'load_influencer_performance'
  | 'fetch_ga4_attribution'
  | 'create_coupon'
  | 'preview_orders'

// ── Flow snapshots ───────────────────────────────────────────────────

export function snapshotLoadInfluencerPerformance(opts: {
  yampiConnected: boolean
  fetchFailed: boolean
}): FlowReadiness {
  const integ: DependencyEntry = {
    name: 'workspace_integrations',
    state: opts.fetchFailed ? 'unavailable' : 'ready',
    lastCheckedAt: Date.now(),
    ...(opts.fetchFailed ? { error: 'Performance fetch failed' } : {}),
  }
  const yampi = checkYampiOrdersReady(opts.yampiConnected)
  return checkFlowReadiness('load_influencer_performance', [integ], [yampi])
}

export function snapshotFetchGa4Attribution(opts: {
  hasGa4Integration: boolean
  hasUtmSources: boolean
  ga4LastFailed: boolean
}): FlowReadiness {
  const ga4 = checkInfGa4Ready(opts.hasGa4Integration, !opts.ga4LastFailed)
  // If we know GA4 is configured but the last call failed, mark as degraded
  if (opts.ga4LastFailed && opts.hasGa4Integration) {
    ga4.state = 'degraded'
    ga4.error = 'Last GA4 call failed or returned envelope error'
  }
  const utm: DependencyEntry = {
    name: 'workspace_integrations',
    state: opts.hasUtmSources ? 'ready' : 'unavailable',
    lastCheckedAt: Date.now(),
    ...(!opts.hasUtmSources ? { error: 'No influencers with UTM sources' } : {}),
  }
  return checkFlowReadiness('fetch_ga4_attribution', [ga4, utm])
}

export function snapshotCreateCoupon(opts: {
  yampiConnected: boolean
  yampiLastFailed: boolean
}): FlowReadiness {
  const yampi = checkYampiReady(opts.yampiLastFailed ? null : 'alias-present', opts.yampiConnected)
  if (opts.yampiLastFailed && opts.yampiConnected) {
    yampi.state = 'degraded'
    yampi.error = 'Last Yampi operation failed'
  }
  return checkFlowReadiness('create_coupon', [yampi])
}

export function snapshotPreviewOrders(opts: {
  yampiConnected: boolean
}): FlowReadiness {
  const yampi = checkYampiOrdersReady(opts.yampiConnected)
  return checkFlowReadiness('preview_orders', [yampi])
}
