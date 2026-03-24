// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/runtime.ts
// Runtime control: stale detection, refresh policies, cooldown.
//
// THRESHOLD CALIBRATION RATIONALE (2026-03-23):
//
// STALE_THRESHOLD_MS = 10 min
//   - Influencer performance depends on Yampi orders (near-realtime)
//     and sequences (manual). 10 min matches performance block.
//   - Recommended range: 5-15 min.
//
// REFRESH_COOLDOWN_MS = 15 sec
//   - Shorter than performance (30s) because influencer views switch
//     frequently (consolidado→macro→micro→ranking).
//   - Each view change triggers a refetch with different params
//     (include_inactive, compare). 15s prevents double-fires.
//   - Recommended range: 10-30 sec.
//
// GA4_COOLDOWN_MS = 1 min
//   - GA4 attribution is a secondary enrichment call.
//   - Only fires on macro/micro views when UTM sources exist.
//   - 1 min prevents re-fetching on rapid view toggles.
//   - Recommended range: 30s-5 min.
//
// To recalibrate: adjust constants below and run
// `npx vitest run __tests__/lib/influencers-state-runtime.test.ts`
// ═══════════════════════════════════════════════════════════════════════

export const STALE_THRESHOLD_MS = 10 * 60 * 1000     // 10 min
export const REFRESH_COOLDOWN_MS = 15 * 1000          // 15 sec
export const GA4_COOLDOWN_MS = 60 * 1000              // 1 min between GA4 fetches

export type InfRefreshState = {
  lastFetchAt: number | null
  lastGa4At: number | null
  fetchCount: number
  canRefresh: boolean
  canFetchGa4: boolean
}

export function createInfRefreshState(): InfRefreshState {
  return { lastFetchAt: null, lastGa4At: null, fetchCount: 0, canRefresh: true, canFetchGa4: true }
}

export function computeStale(lastFetchAt: number | null): boolean {
  if (!lastFetchAt) return true
  return Date.now() - lastFetchAt > STALE_THRESHOLD_MS
}

export function canRefreshNow(lastFetchAt: number | null): boolean {
  if (!lastFetchAt) return true
  return Date.now() - lastFetchAt > REFRESH_COOLDOWN_MS
}

export function canFetchGa4Now(lastGa4At: number | null): boolean {
  if (!lastGa4At) return true
  return Date.now() - lastGa4At > GA4_COOLDOWN_MS
}

export function markFetched(state: InfRefreshState): InfRefreshState {
  return { ...state, lastFetchAt: Date.now(), fetchCount: state.fetchCount + 1, canRefresh: false }
}

export function markGa4Fetched(state: InfRefreshState): InfRefreshState {
  return { ...state, lastGa4At: Date.now(), canFetchGa4: false }
}

export function tickRefresh(state: InfRefreshState): InfRefreshState {
  return { ...state, canRefresh: canRefreshNow(state.lastFetchAt), canFetchGa4: canFetchGa4Now(state.lastGa4At) }
}
