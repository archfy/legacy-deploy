// ═══════════════════════════════════════════════════════════════════════
// lib/performance/runtime.ts
// Runtime control: stale detection, refresh policies, cooldown.
//
// THRESHOLD CALIBRATION RATIONALE (2026-03-23):
//
// STALE_THRESHOLD_MS = 10 min
//   - Meta/Google Ads APIs update hourly; Yampi near-realtime.
//   - 10 min balances freshness vs API rate limits.
//   - At peak usage (9h-18h BRT), a dashboard open for >10 min
//     will show a subtle "dados podem estar desatualizados" banner.
//   - Recommended range: 5-15 min. Below 5 min triggers too many
//     re-fetches for multi-tab users.
//
// REFRESH_COOLDOWN_MS = 30 sec
//   - Prevents rapid re-fetches on period toggle or tab switch.
//   - A user switching between "7d" and "30d" quickly won't trigger
//     2 parallel fetches — only the last one fires.
//   - Recommended range: 15-60 sec.
//
// GA4_SYNC_THRESHOLD_MS = 6 hours
//   - GA4 data is daily-granularity; updates once per day.
//   - 6h means at most 4 auto-syncs per day per workspace.
//   - Matches GA4 API quota of 10K requests/day per property.
//   - Recommended range: 4-12 hours.
//
// To recalibrate: adjust constants below and run
// `npx vitest run __tests__/lib/performance-state-runtime.test.ts`
// ═══════════════════════════════════════════════════════════════════════

export const STALE_THRESHOLD_MS = 10 * 60 * 1000     // 10 min — data considered stale
export const REFRESH_COOLDOWN_MS = 30 * 1000          // 30 sec — min interval between fetches
export const GA4_SYNC_THRESHOLD_MS = 6 * 60 * 60 * 1000 // 6 hours — GA4 auto-sync interval

export type RefreshState = {
  lastFetchAt: number | null
  lastSyncAt: number | null
  fetchCount: number
  isStale: boolean
  canRefresh: boolean
}

export function createRefreshState(): RefreshState {
  return { lastFetchAt: null, lastSyncAt: null, fetchCount: 0, isStale: false, canRefresh: true }
}

export function computeStale(lastFetchAt: number | null): boolean {
  if (!lastFetchAt) return true
  return Date.now() - lastFetchAt > STALE_THRESHOLD_MS
}

export function canRefreshNow(lastFetchAt: number | null): boolean {
  if (!lastFetchAt) return true
  return Date.now() - lastFetchAt > REFRESH_COOLDOWN_MS
}

export function shouldAutoSyncGa4(lastGa4Sync: string | null | undefined): boolean {
  if (!lastGa4Sync) return true
  try {
    const syncDate = new Date(lastGa4Sync + 'T12:00:00-03:00')
    return Date.now() - syncDate.getTime() > GA4_SYNC_THRESHOLD_MS
  } catch { return true }
}

export function markFetched(state: RefreshState): RefreshState {
  return { ...state, lastFetchAt: Date.now(), fetchCount: state.fetchCount + 1, isStale: false, canRefresh: false }
}

export function markSynced(state: RefreshState): RefreshState {
  return { ...state, lastSyncAt: Date.now(), isStale: false }
}

export function tickRefresh(state: RefreshState): RefreshState {
  return { ...state, isStale: computeStale(state.lastFetchAt), canRefresh: canRefreshNow(state.lastFetchAt) }
}
