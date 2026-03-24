// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/state.ts
// Formal state model for Influencers Ops surfaces.
// ═══════════════════════════════════════════════════════════════════════

export type InfluencerState =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'empty'
  | 'degraded'
  | 'error'

export type InfluencerReason =
  | 'empty_no_data'
  | 'empty_no_integration'
  | 'stale_data'
  | 'fetch_failed'
  | 'provider_unavailable'
  | 'permission_denied'
  | 'invalid_period'
  | 'ga4_unavailable'
  | 'yampi_unavailable'
  | null

export type InfluencerStatus = {
  state: InfluencerState
  reason: InfluencerReason
  lastFetchAt: number | null
}

export const INITIAL_INF_STATUS: InfluencerStatus = {
  state: 'idle',
  reason: null,
  lastFetchAt: null,
}

export function resolveInfluencerState(opts: {
  loading: boolean
  hasData: boolean
  yampiConnected: boolean
  fetchError: boolean
  ga4Available?: boolean
  permissionDenied?: boolean
}): { state: InfluencerState; reason: InfluencerReason } {
  if (opts.permissionDenied) return { state: 'error', reason: 'permission_denied' }
  if (opts.loading) return { state: 'loading', reason: null }
  if (opts.fetchError) return { state: 'error', reason: 'fetch_failed' }
  if (!opts.yampiConnected && opts.hasData) return { state: 'degraded', reason: 'yampi_unavailable' }
  if (!opts.yampiConnected && !opts.hasData) return { state: 'empty', reason: 'empty_no_integration' }
  if (!opts.hasData) return { state: 'empty', reason: 'empty_no_data' }
  if (opts.ga4Available === false) return { state: 'degraded', reason: 'ga4_unavailable' }
  return { state: 'ready', reason: null }
}
