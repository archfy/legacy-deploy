// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/capture/types.ts
// Canonical types for the capture pipeline.
// ═══════════════════════════════════════════════════════════════════════

export type RawPost = {
  id: string
  platform: string
  media_type?: string
  caption?: string
  timestamp: string
  permalink?: string
  media_url?: string
  thumbnail_url?: string
  username?: string
  user_id?: string
  user_display_name?: string
  like_count?: number
  comments_count?: number
  children?: Array<{ id: string; media_type: string; media_url?: string }>
  raw?: Record<string, unknown>
}

export type CanonicalMention = {
  workspace_id: string
  watchlist_id: string | null
  platform: string
  source_type: string
  external_post_id: string
  external_creator_id: string | null
  creator_handle: string | null
  creator_name: string | null
  content_text: string | null
  content_url: string | null
  media_url: string | null
  thumbnail_url: string | null
  published_at: string | null
  mention_type: string
  matched_term: string
  context: string
  sentiment: string | null
  engagement_count: number
  raw_payload: Record<string, unknown> | null
}

export type CanonicalComment = {
  workspace_id: string
  mention_id: string | null
  source_id: string
  author_username: string
  author_name: string
  text: string
  sentiment: string | null
  like_count: number
  is_reply: boolean
  parent_id: string | null
  published_at: string
}

export type ScanResult = {
  watchlist_id: string
  mentions_created: number
  mentions_skipped: number
  comments_ingested: number
  alerts_triggered: number
  errors: string[]
  duration_ms: number
}

export type NormalizeResult = {
  mentions: CanonicalMention[]
  comments: CanonicalComment[]
}

export type ProviderFetchResult = {
  posts: RawPost[]
  next_cursor: string | null
  has_more: boolean
}
