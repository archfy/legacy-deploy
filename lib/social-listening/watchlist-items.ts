// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/watchlist-items.ts
// Keywords + Creators management within a watchlist.
// Transplanted from: social-listening.service.ts (addKeyword, addCreator, etc.)
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'
import { logSocial } from './observability'

// ── Keywords ──

export async function listKeywords(watchlistId: string) {
  return db.fetchWatchKeywords(watchlistId)
}

export async function addKeyword(watchlistId: string, keyword: string, matchMode = 'contains') {
  const { data, error } = await db.addWatchKeyword(watchlistId, keyword, matchMode)
  if (!error) logSocial('keyword_added', { data: { watchlistId, keyword, matchMode } })
  return { keyword: data, error }
}

export async function removeKeyword(keywordId: string) {
  await db.deleteWatchKeyword(keywordId)
  logSocial('keyword_removed', { data: { id: keywordId } })
  return { deleted: true }
}

// ── Creators ──

export async function listWatchCreators(watchlistId: string) {
  return db.fetchWatchCreators(watchlistId)
}

export async function addWatchCreator(
  watchlistId: string,
  handle: string,
  platform = 'instagram',
  monitorType = 'all',
) {
  const { data, error } = await db.addWatchCreator(watchlistId, handle, platform, monitorType)
  if (!error) logSocial('watch_creator_added', { data: { watchlistId, handle, platform } })
  return { creator: data, error }
}

export async function removeWatchCreator(creatorId: string) {
  await db.deleteWatchCreator(creatorId)
  logSocial('watch_creator_removed', { data: { id: creatorId } })
  return { deleted: true }
}
