// ═══════════════════════════════════════════════════════════════════════
// lib/creators/contracts.ts
// Typed entities + Zod schemas for Creator Intelligence.
// Domain boundary: creators ≠ influencers.
// Creators = strategic/intelligence layer.
// Influencers = operational/commercial/performance layer.
// ═══════════════════════════════════════════════════════════════════════

import { z } from 'zod'

// ── Enums ────────────────────────────────────────────────────────────

export type CreatorPlatform = 'instagram' | 'tiktok' | 'youtube' | 'twitter'
export type HealthTier = 'excellent' | 'good' | 'average' | 'poor' | 'unknown'
export type BriefStatus = 'draft' | 'active' | 'completed' | 'cancelled'

/**
 * Platform classification:
 * - instagram, tiktok: LIVE — full Social Listening bridge (mentions, comments, alerts)
 * - youtube, twitter: FUTURE CONTRACT — accepted in profiles/media-kit, but health score
 *   and matching use baseline/fallback values. Requires future wave with API providers.
 * See lib/creators/capabilities.ts for formal matrix.
 */
export const PLATFORMS: CreatorPlatform[] = ['instagram', 'tiktok', 'youtube', 'twitter']
export const LIVE_PLATFORMS: CreatorPlatform[] = ['instagram', 'tiktok']
export const FUTURE_PLATFORMS: CreatorPlatform[] = ['youtube', 'twitter']
export const HEALTH_TIERS: HealthTier[] = ['excellent', 'good', 'average', 'poor', 'unknown']
export const BRIEF_STATUSES: BriefStatus[] = ['draft', 'active', 'completed', 'cancelled']

// ── Entities ─────────────────────────────────────────────────────────

export interface CreatorProfile {
  id: string
  workspace_id: string
  canonical_name: string
  primary_platform: CreatorPlatform
  primary_handle: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  country: string | null
  language: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface CreatorPlatformProfile {
  id: string
  creator_id: string
  platform: CreatorPlatform
  external_creator_id: string | null
  handle: string
  display_name: string | null
  followers_count: number
  engagement_rate: number
  avg_views: number
  avg_likes: number
  avg_comments: number
  raw_payload: Record<string, unknown>
  updated_at: string
}

export interface CreatorHealthScore {
  id: string
  creator_id: string
  workspace_id: string
  score: number
  tier: HealthTier
  signals_json: HealthSignals
  computed_at: string
}

export interface HealthSignals {
  mention_frequency: number
  sentiment_trend: number
  recent_engagement: number
  watchlist_presence: number
  negative_alert_count: number
  activity_consistency: number
}

export interface CreatorMediaKit {
  id: string
  creator_id: string
  workspace_id: string
  headline: string | null
  short_bio: string | null
  categories: string[]
  audience_summary: string | null
  platform_summary_json: PlatformSummary[]
  links_json: MediaKitLink[]
  updated_at: string
}

export interface PlatformSummary {
  platform: CreatorPlatform
  handle: string
  followers: number
  engagement_rate: number
}

export interface MediaKitLink {
  label: string
  url: string
}

export interface CampaignBrief {
  id: string
  workspace_id: string
  name: string
  objective: string | null
  target_audience: string | null
  platforms: string[]
  categories: string[]
  tone: string | null
  budget_range: string | null
  must_have: string | null
  nice_to_have: string | null
  status: BriefStatus
  created_at: string
  updated_at: string
}

export interface CreatorMatch {
  id: string
  workspace_id: string
  brief_id: string
  creator_id: string
  score: number
  reasons_json: MatchReason[]
  computed_at: string
  creator_profiles?: CreatorProfile
}

export interface MatchReason {
  signal: string
  weight: number
  value: number
  detail: string
}

// ── Zod schemas ──────────────────────────────────────────────────────

export const createCreatorSchema = z.object({
  workspace_id: z.string().uuid(),
  canonical_name: z.string().min(1).max(200),
  primary_platform: z.enum(['instagram', 'tiktok', 'youtube', 'twitter']).default('instagram'),
  primary_handle: z.string().min(1).max(100),
  display_name: z.string().max(200).optional(),
  avatar_url: z.string().url().optional().or(z.literal('')),
  bio: z.string().max(2000).optional(),
  country: z.string().max(5).optional(),
  language: z.string().max(10).optional(),
})

export const updateCreatorSchema = z.object({
  canonical_name: z.string().min(1).max(200).optional(),
  display_name: z.string().max(200).optional(),
  avatar_url: z.string().url().optional().or(z.literal('')),
  bio: z.string().max(2000).optional(),
  country: z.string().max(5).optional(),
  language: z.string().max(10).optional(),
  is_active: z.boolean().optional(),
})

export const upsertPlatformProfileSchema = z.object({
  platform: z.enum(['instagram', 'tiktok', 'youtube', 'twitter']),
  handle: z.string().min(1).max(100),
  external_creator_id: z.string().optional(),
  display_name: z.string().max(200).optional(),
  followers_count: z.number().int().min(0).optional(),
  engagement_rate: z.number().min(0).max(100).optional(),
  avg_views: z.number().int().min(0).optional(),
  avg_likes: z.number().int().min(0).optional(),
  avg_comments: z.number().int().min(0).optional(),
  raw_payload: z.record(z.string(), z.unknown()).optional(),
})

export const createBriefSchema = z.object({
  workspace_id: z.string().uuid(),
  name: z.string().min(1).max(200),
  objective: z.string().max(2000).optional(),
  target_audience: z.string().max(1000).optional(),
  platforms: z.array(z.string()).optional(),
  categories: z.array(z.string()).optional(),
  tone: z.string().max(200).optional(),
  budget_range: z.string().max(100).optional(),
  must_have: z.string().max(2000).optional(),
  nice_to_have: z.string().max(2000).optional(),
  status: z.enum(['draft', 'active', 'completed', 'cancelled']).optional(),
})

export const updateBriefSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  objective: z.string().max(2000).optional(),
  target_audience: z.string().max(1000).optional(),
  platforms: z.array(z.string()).optional(),
  categories: z.array(z.string()).optional(),
  tone: z.string().max(200).optional(),
  budget_range: z.string().max(100).optional(),
  must_have: z.string().max(2000).optional(),
  nice_to_have: z.string().max(2000).optional(),
  status: z.enum(['draft', 'active', 'completed', 'cancelled']).optional(),
})

export const upsertMediaKitSchema = z.object({
  headline: z.string().max(200).optional(),
  short_bio: z.string().max(2000).optional(),
  categories: z.array(z.string()).optional(),
  audience_summary: z.string().max(2000).optional(),
  platform_summary_json: z.array(z.object({
    platform: z.string(),
    handle: z.string(),
    followers: z.number(),
    engagement_rate: z.number(),
  })).optional(),
  links_json: z.array(z.object({
    label: z.string(),
    url: z.string().url(),
  })).optional(),
})

export const computeMatchSchema = z.object({
  workspace_id: z.string().uuid(),
  brief_id: z.string().uuid(),
})

// ── Tier computation ─────────────────────────────────────────────────

export function tierFromScore(score: number): HealthTier {
  if (score >= 80) return 'excellent'
  if (score >= 60) return 'good'
  if (score >= 40) return 'average'
  if (score >= 1) return 'poor'
  return 'unknown'
}
