// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/ingestion/engine.ts
// Core scan orchestrator — pure business logic, no inline I/O.
// DB access via lib/social-listening/db.ts.
// Alert evaluation via lib/social-listening/alert-evaluator.ts.
// ═══════════════════════════════════════════════════════════════════════

import { processBatch } from '../capture/pipeline'
import type { RawPost, ScanResult } from '../capture/types'
import {
  fetchWatchlistForScan, fetchWatchlistKeywordsForScan,
  fetchWatchlistCreatorsForScan, upsertMention, updateWatchlistScanStatus,
} from '../db'
import { canProceed, consume, withRetry } from '../rate-limit'
import { evaluateAlertRules } from '../alert-evaluator'
import { logScan } from '../scan-observability'

/**
 * Scan a single watchlist: match posts against keywords/creators,
 * create mentions, evaluate alert rules.
 */
export async function scanWatchlist(
  workspaceId: string,
  watchlistId: string,
  posts: RawPost[],
): Promise<ScanResult> {
  const start = Date.now()
  const errors: string[] = []

  logScan('social_scan_started', { workspace_id: workspaceId, data: { watchlist_id: watchlistId, post_count: posts.length } })

  // Rate limit
  if (!(await canProceed(workspaceId))) {
    logScan('social_scan_skipped', { workspace_id: workspaceId, message: 'Rate limit exceeded' })
    return { watchlist_id: watchlistId, mentions_created: 0, mentions_skipped: 0, comments_ingested: 0, alerts_triggered: 0, errors: ['Rate limit exceeded'], duration_ms: Date.now() - start }
  }
  await consume(workspaceId)

  // Load watchlist config via db.ts
  const { data: wlData } = await fetchWatchlistForScan(watchlistId, workspaceId)
  if (!wlData) {
    return { watchlist_id: watchlistId, mentions_created: 0, mentions_skipped: 0, comments_ingested: 0, alerts_triggered: 0, errors: ['Watchlist not found'], duration_ms: Date.now() - start }
  }

  const { data: keywords } = await fetchWatchlistKeywordsForScan(watchlistId)
  const { data: creators } = await fetchWatchlistCreatorsForScan(watchlistId)

  const watchlistCtx = {
    id: watchlistId,
    workspace_id: workspaceId,
    keywords: keywords ?? [],
    creators: creators ?? [],
  }

  // Process batch through pipeline
  const { mentions, skipped, errors: batchErrors } = await processBatch(posts, watchlistCtx)
  errors.push(...batchErrors)

  // Persist mentions via db.ts
  let created = 0
  for (const m of mentions) {
    const { error } = await withRetry(() => upsertMention({
      workspace_id: m.workspace_id,
      platform: m.platform,
      media_id: m.external_post_id,
      mention_type: m.mention_type,
      matched_term: m.matched_term,
      context: m.context,
      sentiment: m.sentiment,
      source_url: m.content_url,
      source_type: m.source_type,
      external_post_id: m.external_post_id,
      external_creator_id: m.external_creator_id,
      creator_handle: m.creator_handle,
      creator_name: m.creator_name,
      creator_username: m.creator_handle,
      content_text: m.content_text,
      content_url: m.content_url,
      media_url: m.media_url,
      thumbnail_url: m.thumbnail_url,
      caption: m.content_text,
      username: m.creator_handle,
      timestamp: m.published_at,
      engagement_count: m.engagement_count,
      raw_payload: m.raw_payload,
      watchlist_id: m.watchlist_id,
      status: 'new',
    }))

    if (!error) created++
    else errors.push(`Mention persist: ${String(error)}`)
  }

  // Update watchlist scan status via db.ts
  await updateWatchlistScanStatus(watchlistId, {
    last_scan_at: new Date().toISOString(),
    last_scan_status: errors.length > 0 ? 'partial' : 'success',
    last_scan_mentions_count: created,
    last_scan_error: errors.length > 0 ? errors[0] : null,
    updated_at: new Date().toISOString(),
  })

  // Evaluate alert rules (separate module) — returns count for telemetry
  let alertsTriggered = 0
  if (created > 0) {
    alertsTriggered = await evaluateAlertRules(workspaceId)
  }

  const duration_ms = Date.now() - start
  logScan('social_scan_succeeded', { workspace_id: workspaceId, duration_ms, data: { watchlist_id: watchlistId, created, skipped, errors: errors.length } })

  return { watchlist_id: watchlistId, mentions_created: created, mentions_skipped: skipped, comments_ingested: 0, alerts_triggered: alertsTriggered, errors, duration_ms }
}
