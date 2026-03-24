// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/capture/pipeline.ts
// Capture pipeline — orchestrates fetch → normalize → dedup → persist.
// Transplanted from: capture-pipeline.ts + ingestion-engine.ts
// ═══════════════════════════════════════════════════════════════════════

import type { RawPost, CanonicalMention } from './types'
import { normalizePostToMention, matchKeyword } from './normalizers'
import { isDuplicate, recordIngestEvent } from '../dedup'
import { logScan } from '../scan-observability'

type WatchlistContext = {
  id: string
  workspace_id: string
  keywords: Array<{ keyword: string; match_type: string }>
  creators: Array<{ handle: string }>
}

/**
 * Process a batch of raw posts against a watchlist.
 * Returns mentions to persist and dedup stats.
 */
export async function processBatch(
  posts: RawPost[],
  watchlist: WatchlistContext,
): Promise<{ mentions: CanonicalMention[]; skipped: number; errors: string[] }> {
  const mentions: CanonicalMention[] = []
  let skipped = 0
  const errors: string[] = []

  for (const post of posts) {
    try {
      const textToScan = `${post.caption ?? ''} ${post.username ?? ''}`.toLowerCase()

      // Keyword matching
      for (const kw of watchlist.keywords) {
        if (matchKeyword(textToScan, kw.keyword, kw.match_type)) {
          const eventKey = `${post.id}:keyword:${kw.keyword}`
          const dup = await isDuplicate(watchlist.workspace_id, post.platform, eventKey)
          if (dup) { skipped++; continue }

          mentions.push(normalizePostToMention(post, watchlist.workspace_id, watchlist.id, 'keyword', kw.keyword))
          await recordIngestEvent(watchlist.workspace_id, post.platform, eventKey, 'keyword')
        }
      }

      // Creator monitoring
      for (const wc of watchlist.creators) {
        if (post.username?.toLowerCase() === wc.handle.toLowerCase()) {
          const eventKey = `${post.id}:creator:${wc.handle}`
          const dup = await isDuplicate(watchlist.workspace_id, post.platform, eventKey)
          if (dup) { skipped++; continue }

          mentions.push(normalizePostToMention(post, watchlist.workspace_id, watchlist.id, 'creator', `@${wc.handle}`))
          await recordIngestEvent(watchlist.workspace_id, post.platform, eventKey, 'creator')
        }
      }

      // Brand @mention detection
      const atMentions = (post.caption ?? '').match(/@[\w.]+/g) ?? []
      for (const mention of atMentions) {
        const username = mention.slice(1).toLowerCase()
        const brandKw = watchlist.keywords.find(k => k.keyword.toLowerCase() === username || k.keyword.toLowerCase() === mention.toLowerCase())
        if (brandKw) {
          const eventKey = `${post.id}:brand:${mention}`
          const dup = await isDuplicate(watchlist.workspace_id, post.platform, eventKey)
          if (dup) { skipped++; continue }

          mentions.push(normalizePostToMention(post, watchlist.workspace_id, watchlist.id, 'brand', mention))
          await recordIngestEvent(watchlist.workspace_id, post.platform, eventKey, 'brand')
        }
      }

      // Hashtag extraction
      const hashtags = (post.caption ?? '').match(/#[\w]+/g) ?? []
      for (const hashtag of hashtags) {
        const hashKw = watchlist.keywords.find(k =>
          k.keyword.toLowerCase() === hashtag.toLowerCase() || k.keyword.toLowerCase() === hashtag.slice(1).toLowerCase()
        )
        if (hashKw) {
          const eventKey = `${post.id}:hashtag:${hashtag}`
          const dup = await isDuplicate(watchlist.workspace_id, post.platform, eventKey)
          if (dup) { skipped++; continue }

          mentions.push(normalizePostToMention(post, watchlist.workspace_id, watchlist.id, 'hashtag', hashtag))
          await recordIngestEvent(watchlist.workspace_id, post.platform, eventKey, 'hashtag')
        }
      }
    } catch (err) {
      errors.push(`Post ${post.id}: ${err instanceof Error ? err.message : String(err)}`)
      logScan('social_scan_failed', { workspace_id: watchlist.workspace_id, data: { post_id: post.id, error: String(err) } })
    }
  }

  return { mentions, skipped, errors }
}
