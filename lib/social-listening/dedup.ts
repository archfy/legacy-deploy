// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/dedup.ts
// Dedup / idempotency for social listening ingest events.
// Transplanted from: packages/dedup (2-tier: source_id + SHA256)
// Adapted: uses social_ingest_events table for claim-based dedup.
// ═══════════════════════════════════════════════════════════════════════

import { checkIngestEvent, upsertIngestEvent, checkCommentExists } from './db'
import { logScan } from './scan-observability'


/**
 * Check if an ingest event has already been processed.
 * event_key format: `{external_post_id}:{type}:{term}`
 */
export async function isDuplicate(
  workspaceId: string,
  platform: string,
  eventKey: string,
): Promise<boolean> {
  const { data } = await checkIngestEvent(workspaceId, platform, eventKey)

  const dup = Array.isArray(data) && data.length > 0
  if (dup) logScan('social_dedup_hit', { workspace_id: workspaceId, data: { event_key: eventKey } })
  return dup
}

/** Record a processed ingest event (claim the key) */
export async function recordIngestEvent(
  workspaceId: string,
  platform: string,
  eventKey: string,
  sourceType: string,
): Promise<void> {
  await upsertIngestEvent({
    workspace_id: workspaceId,
    platform,
    event_key: eventKey,
    source_type: sourceType,
    status: 'processed',
    processed_at: new Date().toISOString(),
  })
}

/** Check if a comment source_id has been ingested */
export async function isCommentDuplicate(
  workspaceId: string,
  sourceId: string,
): Promise<boolean> {
  const { data } = await checkCommentExists(workspaceId, sourceId)

  return Array.isArray(data) && data.length > 0
}
