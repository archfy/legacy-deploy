// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/comments.ts
// Comments ingestion service.
// Transplanted from: ingestion-engine.ts (ingestComments)
// ═══════════════════════════════════════════════════════════════════════

import { upsertComment } from './db'
import { normalizeComment } from './capture/normalizers'
import { isCommentDuplicate } from './dedup'
import { logScan } from './scan-observability'


type RawComment = {
  source_id: string
  author_username: string
  author_name?: string
  text: string
  like_count?: number
  is_reply?: boolean
  parent_id?: string
  published_at: string
}

export async function ingestComments(
  workspaceId: string,
  mentionId: string | null,
  comments: RawComment[],
): Promise<{ ingested: number; skipped: number; errors: string[] }> {
  let ingested = 0
  let skipped = 0
  const errors: string[] = []

  for (const c of comments) {
    try {
      const dup = await isCommentDuplicate(workspaceId, c.source_id)
      if (dup) { skipped++; continue }

      const normalized = normalizeComment(c, workspaceId, mentionId)
      const { error } = await upsertComment({
        ...normalized,
        workspace_id: workspaceId,
      })

      if (error) {
        errors.push(`Comment ${c.source_id}: ${String(error)}`)
      } else {
        ingested++
        logScan('social_comment_ingested', { workspace_id: workspaceId, data: { source_id: c.source_id } })
      }
    } catch (err) {
      errors.push(`Comment ${c.source_id}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return { ingested, skipped, errors }
}
