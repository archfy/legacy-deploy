// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/watchlists.ts
// Watchlist service — CRUD operations for watchlists.
// Transplanted from: social-listening.service.ts (getWatchlists, createWatchlist, etc.)
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'
import { logSocial } from './observability'

export async function listWatchlists(workspaceId: string) {
  const { data, error } = await db.fetchWatchlists(workspaceId)
  if (error) return { watchlists: [], error }

  const enriched = []
  for (const wl of data ?? []) {
    const wlId = (wl as Record<string, unknown>).id as string
    const { data: kws } = await db.fetchWatchKeywords(wlId)
    const { data: crs } = await db.fetchWatchCreators(wlId)
    enriched.push({
      ...wl,
      keyword_count: (kws as unknown[] | null)?.length ?? 0,
      creator_count: (crs as unknown[] | null)?.length ?? 0,
      keywords: ((kws ?? []) as unknown[]).slice(0, 10),
      creators: ((crs ?? []) as unknown[]).slice(0, 10),
    })
  }

  logSocial('watchlist_list', { workspace_id: workspaceId, data: { count: enriched.length } })
  return { watchlists: enriched, error: null }
}

export async function createWatchlist(workspaceId: string, name: string, description = '') {
  const { data, error } = await db.createWatchlist(workspaceId, name, description)
  if (!error) logSocial('watchlist_created', { workspace_id: workspaceId, data: { name } })
  return { watchlist: data, error }
}

export async function getWatchlist(id: string, workspaceId: string) {
  const { data, error } = await db.fetchWatchlistById(id, workspaceId)
  if (error || !data) return { watchlist: null, error }

  const { data: kws } = await db.fetchWatchKeywords(id)
  const { data: crs } = await db.fetchWatchCreators(id)
  return {
    watchlist: { ...data, keywords: kws ?? [], creators: crs ?? [] },
    error: null,
  }
}

export async function archiveWatchlist(id: string, workspaceId: string) {
  const result = await db.updateWatchlistStatus(id, workspaceId, 'archived')
  logSocial('watchlist_archived', { workspace_id: workspaceId, data: { id } })
  return result
}

export async function updateWatchlist(id: string, workspaceId: string, updates: { name?: string; description?: string; status?: string }) {
  // Use the generic update path
  if (updates.status) {
    await db.updateWatchlistStatus(id, workspaceId, updates.status)
  }
  logSocial('watchlist_updated', { workspace_id: workspaceId, data: { id, ...updates } })
  return { success: true }
}
