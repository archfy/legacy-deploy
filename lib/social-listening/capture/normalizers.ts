// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/capture/normalizers.ts
// Transform raw platform payloads into canonical mention/comment shapes.
// Transplanted from: capture/normalizer.ts + ingestion-engine.ts
// ═══════════════════════════════════════════════════════════════════════

import type { RawPost, CanonicalMention, CanonicalComment } from './types'
import { quickSentiment } from '../sentiment'

/** Normalize a raw post into a canonical mention */
export function normalizePostToMention(
  post: RawPost,
  workspaceId: string,
  watchlistId: string | null,
  mentionType: string,
  matchedTerm: string,
): CanonicalMention {
  const caption = post.caption ?? ''
  return {
    workspace_id: workspaceId,
    watchlist_id: watchlistId,
    platform: post.platform,
    source_type: 'post',
    external_post_id: post.id,
    external_creator_id: post.user_id ?? null,
    creator_handle: post.username ?? null,
    creator_name: post.user_display_name ?? null,
    content_text: caption || null,
    content_url: post.permalink ?? null,
    media_url: post.media_url ?? post.thumbnail_url ?? null,
    thumbnail_url: post.thumbnail_url ?? null,
    published_at: post.timestamp ?? null,
    mention_type: mentionType,
    matched_term: matchedTerm,
    context: extractContext(caption, matchedTerm, 120),
    sentiment: quickSentiment(caption),
    engagement_count: (post.like_count ?? 0) + (post.comments_count ?? 0),
    raw_payload: post.raw ?? null,
  }
}

/** Normalize a raw comment */
export function normalizeComment(
  comment: { source_id: string; author_username: string; author_name?: string; text: string; like_count?: number; is_reply?: boolean; parent_id?: string; published_at: string },
  workspaceId: string,
  mentionId: string | null,
): CanonicalComment {
  return {
    workspace_id: workspaceId,
    mention_id: mentionId,
    source_id: comment.source_id,
    author_username: comment.author_username,
    author_name: comment.author_name ?? '',
    text: comment.text,
    sentiment: quickSentiment(comment.text),
    like_count: comment.like_count ?? 0,
    is_reply: comment.is_reply ?? false,
    parent_id: comment.parent_id ?? null,
    published_at: comment.published_at,
  }
}

/** Extract context around a matched term */
export function extractContext(text: string, term: string, maxLen: number): string {
  if (!text) return ''
  const idx = text.toLowerCase().indexOf(term.toLowerCase())
  if (idx === -1) return text.substring(0, maxLen)
  const start = Math.max(0, idx - 40)
  const end = Math.min(text.length, idx + term.length + 80)
  let excerpt = text.substring(start, end)
  if (start > 0) excerpt = '...' + excerpt
  if (end < text.length) excerpt = excerpt + '...'
  return excerpt.substring(0, maxLen)
}

/** Match keyword against text */
export function matchKeyword(text: string, keyword: string, matchType: string): boolean {
  const kw = keyword.toLowerCase()
  const lower = text.toLowerCase()
  switch (matchType) {
    case 'exact': return lower.split(/\s+/).includes(kw)
    case 'regex':
      try { return new RegExp(keyword, 'i').test(text) }
      catch { return false }
    case 'contains':
    default: return lower.includes(kw)
  }
}
