// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/contracts/schemas.ts
// Zod schemas for social listening domain validation.
// Transplanted from: packages/contracts/src/schemas/index.ts
// ═══════════════════════════════════════════════════════════════════════

import { z } from 'zod'

export const createWatchlistSchema = z.object({
  workspace_id: z.string().uuid(),
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
})

export const updateWatchlistSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  status: z.enum(['active', 'paused', 'archived']).optional(),
})

export const addKeywordSchema = z.object({
  keyword: z.string().min(1).max(200),
  match_mode: z.enum(['contains', 'exact', 'regex']).default('contains'),
})

export const addWatchCreatorSchema = z.object({
  handle: z.string().min(1).max(100),
  platform: z.enum(['instagram', 'tiktok']).default('instagram'),
  display_name: z.string().max(200).optional(),
  external_creator_id: z.string().optional(),
})

export const listMentionsSchema = z.object({
  workspace_id: z.string().uuid(),
  limit: z.coerce.number().int().min(1).max(50).default(30),
  offset: z.coerce.number().int().min(0).default(0),
  mention_type: z.enum(['keyword', 'brand', 'creator', 'hashtag', 'tag', 'comment']).optional(),
  sentiment: z.enum(['positive', 'negative', 'neutral']).optional(),
  status: z.enum(['new', 'reviewed', 'archived']).optional(),
  watchlist_id: z.string().uuid().optional(),
  platform: z.enum(['instagram', 'tiktok']).optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
})

export const mentionStatsSchema = z.object({
  workspace_id: z.string().uuid(),
  period: z.enum(['7d', '30d', '3m']).default('30d'),
})

export const createAlertRuleSchema = z.object({
  workspace_id: z.string().uuid(),
  watchlist_id: z.string().uuid().optional(),
  name: z.string().min(1).max(100),
  code: z.string().min(1).max(50),
  rule_type: z.enum(['mention_spike', 'negative_sentiment', 'competitor_mention', 'creator_volume']),
  severity: z.enum(['info', 'warning', 'critical']).default('warning'),
  config_json: z.record(z.string(), z.unknown()).default({}),
})

export const updateAlertSchema = z.object({
  status: z.enum(['read', 'dismissed']),
})

// ── Scan / Ingest route schemas ──

export const scanRequestSchema = z.object({
  workspace_id: z.string().uuid(),
  watchlist_id: z.string().uuid(),
  platform: z.enum(['instagram', 'tiktok']).default('instagram'),
  posts: z.array(z.object({
    id: z.string(),
    platform: z.string(),
    caption: z.string().optional(),
    timestamp: z.string().optional(),
    username: z.string().optional(),
    user_id: z.string().optional(),
    like_count: z.number().optional(),
    comments_count: z.number().optional(),
  })).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(25),
  dry_run: z.boolean().default(false),
})

export const commentsIngestSchema = z.object({
  workspace_id: z.string().uuid(),
  mention_id: z.string().uuid().optional(),
  comments: z.array(z.object({
    source_id: z.string().min(1),
    author_username: z.string().min(1),
    author_name: z.string().optional(),
    text: z.string().min(1),
    like_count: z.number().optional(),
    is_reply: z.boolean().optional(),
    parent_id: z.string().optional(),
    published_at: z.string(),
  })).min(1),
})

// ── Watchlist PATCH actions ──

export const watchlistPatchSchema = z.object({
  workspace_id: z.string().uuid(),
  id: z.string().uuid(),
  action: z.enum(['add_keyword', 'remove_keyword', 'add_creator', 'remove_creator', 'archive']),
  keyword: z.string().min(1).optional(),
  match_type: z.enum(['contains', 'exact', 'regex']).optional(),
  keyword_id: z.string().optional(),
  creator_username: z.string().min(1).optional(),
  platform: z.string().optional(),
  monitor_type: z.enum(['all', 'mentions_only', 'posts_only']).optional(),
  creator_id: z.string().optional(),
})

// ── Alert rules CRUD ──

export const alertRuleCreateSchema = z.object({
  workspace_id: z.string().uuid(),
  name: z.string().min(1).max(100),
  rule_type: z.enum(['mention_spike', 'negative_sentiment', 'competitor_mention', 'creator_volume']),
  config_json: z.record(z.string(), z.unknown()).default({}),
})

export const alertRulePatchSchema = z.object({
  workspace_id: z.string().uuid(),
  rule_id: z.string().uuid(),
  action: z.enum(['toggle', 'delete']),
  is_active: z.boolean().optional(),
})
