// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/contracts/entities.ts
// Transplanted from: packages/contracts/src/entities/index.ts
// Adapted: organization_id → workspace_id, Prisma types → plain TS
// ═══════════════════════════════════════════════════════════════════════

import type {
  WatchlistStatus, KeywordMatchMode, MonitorType, Platform,
  MentionType, Sentiment, MentionStatus,
  AlertSeverity, AlertStatus, AlertRuleType,
} from './enums'

export interface Watchlist {
  id: string
  workspace_id: string
  name: string
  description: string
  status: WatchlistStatus
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface WatchKeyword {
  id: string
  watchlist_id: string
  keyword: string
  match_mode: KeywordMatchMode
  is_active: boolean
  created_at: string
}

export interface WatchCreator {
  id: string
  watchlist_id: string
  external_creator_id: string | null
  platform: Platform
  handle: string
  display_name: string
  monitor_type: MonitorType
  is_active: boolean
  created_at: string
}

export interface SocialMention {
  id: string
  workspace_id: string
  watchlist_id: string | null
  platform: Platform
  source_type: string
  external_post_id: string
  external_creator_id: string | null
  creator_handle: string | null
  creator_name: string | null
  content_text: string | null
  content_url: string | null
  media_url: string | null
  published_at: string | null
  mention_type: MentionType | null
  sentiment: Sentiment | null
  engagement_count: number
  raw_payload: Record<string, unknown> | null
  status: MentionStatus
  created_at: string
  updated_at: string
}

export interface SocialComment {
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

export interface SocialAlert {
  id: string
  workspace_id: string
  watchlist_id: string | null
  mention_id: string | null
  rule_code: string | null
  severity: AlertSeverity
  title: string
  message: string
  status: AlertStatus
  data: Record<string, unknown>
  triggered_at: string
  created_at: string
}

export interface SocialAlertRule {
  id: string
  workspace_id: string
  watchlist_id: string | null
  code: string
  name: string
  rule_type: AlertRuleType
  severity: AlertSeverity
  is_active: boolean
  config_json: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface MentionStats {
  total: number
  by_type: Record<string, number>
  by_sentiment: Record<string, number>
  by_platform: Record<string, number>
  period: string
}
