// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/types.ts
// ═══════════════════════════════════════════════════════════════════════
// Domain types for Social Listening block.
// Transplanted from donor: Prisma schema + contracts/enums.
// Adapted: Prisma → Supabase, Organization → Workspace.
// ═══════════════════════════════════════════════════════════════════════

// ── Watchlists ──

export type WatchlistStatus = 'active' | 'paused' | 'archived'

export type Watchlist = {
  id: string
  workspace_id: string
  name: string
  description: string
  status: WatchlistStatus
  created_at: string
  updated_at: string
}

export type WatchKeywordMatchType = 'contains' | 'exact' | 'regex'

export type WatchKeyword = {
  id: string
  watchlist_id: string
  keyword: string
  match_type: WatchKeywordMatchType
  created_at: string
}

export type WatchCreatorMonitorType = 'all' | 'mentions_only' | 'posts_only'

export type WatchCreator = {
  id: string
  watchlist_id: string
  creator_username: string
  creator_platform: string
  monitor_type: WatchCreatorMonitorType
  created_at: string
}

// ── Mentions ──

export type MentionType = 'keyword' | 'brand' | 'creator' | 'hashtag' | 'tag' | 'comment'

export type Sentiment = 'positive' | 'negative' | 'neutral'

export type Mention = {
  id: string
  workspace_id: string
  platform: string
  media_id: string
  media_type: string | null
  media_url: string | null
  thumbnail_url: string | null
  permalink: string | null
  caption: string | null
  username: string | null
  mention_type: MentionType | null
  matched_term: string | null
  context: string
  source_url: string | null
  creator_username: string | null
  sentiment: Sentiment | null
  hashtag: string | null
  like_count: number
  comments_count: number
  timestamp: string | null
  status: string
  claude_analysis: Record<string, unknown> | null
  watchlist_id: string | null
  created_at: string
  updated_at: string
}

// ── Comments ──

export type Comment = {
  id: string
  workspace_id: string
  mention_id: string | null
  source_id: string
  author_username: string
  author_name: string
  text: string
  sentiment: Sentiment | null
  like_count: number
  is_reply: boolean
  parent_id: string | null
  published_at: string
  created_at: string
}

// ── Alerts ──

export type AlertSeverity = 'info' | 'warning' | 'critical'
export type AlertStatus = 'unread' | 'read' | 'dismissed'
export type AlertRuleType = 'mention_spike' | 'negative_sentiment' | 'competitor_mention' | 'creator_volume'

export type AlertRule = {
  id: string
  workspace_id: string
  name: string
  rule_type: AlertRuleType
  config: Record<string, unknown>
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export type SocialAlert = {
  id: string
  workspace_id: string
  alert_rule_id: string | null
  severity: AlertSeverity
  title: string
  body: string
  data: Record<string, unknown>
  status: AlertStatus
  created_at: string
}

// ── Mention Stats ──

export type MentionStats = {
  total: number
  by_type: Record<string, number>
  by_sentiment: Record<string, number>
  period: string
}
