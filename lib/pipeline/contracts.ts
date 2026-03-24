// ═══════════════════════════════════════════════════════════════════════
// lib/pipeline/contracts.ts
// Types + Zod schemas for Pipeline / Kanban / Ads Monitorados.
// Domain boundary:
//   Pipeline = operational workflow for creators/mentions/posts/ads
//   NOT a generic kanban. NOT a duplication of Block 1 ads engine.
// ═══════════════════════════════════════════════════════════════════════

import { z } from 'zod'

// ── Enums ────────────────────────────────────────────────────────────

export const BOARD_SCOPES = ['creators', 'mentions', 'ads', 'campaigns', 'general'] as const
export type BoardScope = (typeof BOARD_SCOPES)[number]

export const STAGES = ['inbox', 'triage', 'shortlisted', 'contacted', 'negotiating', 'approved', 'active', 'archived'] as const
export type Stage = (typeof STAGES)[number]

export const CARD_TYPES = ['creator', 'mention', 'post', 'ad', 'campaign', 'alert'] as const
export type CardType = (typeof CARD_TYPES)[number]

export const PRIORITIES = ['critical', 'high', 'medium', 'low'] as const
export type Priority = (typeof PRIORITIES)[number]

export const CARD_STATUSES = ['open', 'in_progress', 'done', 'cancelled'] as const
export type CardStatus = (typeof CARD_STATUSES)[number]

export const EVENT_TYPES = ['created', 'moved', 'status_changed', 'priority_changed', 'scored', 'note_added', 'linked', 'unlinked'] as const
export type EventType = (typeof EVENT_TYPES)[number]

export const AD_PLATFORMS = ['meta', 'google', 'tiktok', 'other'] as const
export type AdPlatform = (typeof AD_PLATFORMS)[number]

export const AD_STATUSES = ['active', 'paused', 'ended', 'removed'] as const
export type AdStatus = (typeof AD_STATUSES)[number]

export const AD_ENTITY_TYPES = ['creator', 'mention', 'post'] as const
export type AdEntityType = (typeof AD_ENTITY_TYPES)[number]

// ── Entities ─────────────────────────────────────────────────────────

export interface PipelineBoard {
  id: string
  workspace_id: string
  name: string
  scope: BoardScope
  created_at: string
  updated_at: string
}

export interface PipelineCard {
  id: string
  workspace_id: string
  board_id: string
  stage: Stage
  entity_type: CardType
  entity_id: string
  title: string
  subtitle: string | null
  priority: Priority
  status: CardStatus
  score: number
  metadata_json: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface PipelineCardEvent {
  id: string
  workspace_id: string
  card_id: string
  event_type: EventType
  from_stage: string | null
  to_stage: string | null
  actor_id: string | null
  payload_json: Record<string, unknown>
  created_at: string
}

export interface AdUsageFlag {
  id: string
  workspace_id: string
  entity_type: AdEntityType
  entity_id: string
  ad_platform: AdPlatform
  external_ad_id: string | null
  campaign_name: string | null
  adset_name: string | null
  ad_name: string | null
  status: AdStatus
  observed_at: string
  metadata_json: Record<string, unknown>
  created_at: string
}

export interface CardDetail {
  card: PipelineCard
  events: PipelineCardEvent[]
  ad_flags: AdUsageFlag[]
  entity_data: Record<string, unknown> | null
}

// ── Zod schemas ──────────────────────────────────────────────────────

export const createBoardSchema = z.object({
  workspace_id: z.string().uuid(),
  name: z.string().min(1).max(200),
  scope: z.enum(BOARD_SCOPES).default('creators'),
})

export const createCardSchema = z.object({
  workspace_id: z.string().uuid(),
  board_id: z.string().uuid(),
  entity_type: z.enum(CARD_TYPES),
  entity_id: z.string().min(1),
  title: z.string().min(1).max(300),
  subtitle: z.string().max(500).optional(),
  priority: z.enum(PRIORITIES).default('medium'),
  stage: z.enum(STAGES).default('inbox'),
  score: z.number().min(0).max(100).optional(),
  metadata_json: z.record(z.string(), z.unknown()).optional(),
})

export const moveCardSchema = z.object({
  workspace_id: z.string().uuid(),
  to_stage: z.enum(STAGES),
  actor_id: z.string().optional(),
})

export const linkAdSchema = z.object({
  workspace_id: z.string().uuid(),
  entity_type: z.enum(AD_ENTITY_TYPES),
  entity_id: z.string().min(1),
  ad_platform: z.enum(AD_PLATFORMS).default('meta'),
  external_ad_id: z.string().optional(),
  campaign_name: z.string().max(300).optional(),
  adset_name: z.string().max(300).optional(),
  ad_name: z.string().max(300).optional(),
  status: z.enum(AD_STATUSES).default('active'),
  metadata_json: z.record(z.string(), z.unknown()).optional(),
})

export const unlinkAdSchema = z.object({
  workspace_id: z.string().uuid(),
  id: z.string().uuid(),
})

// ── Stage transition validation ──────────────────────────────────────

const STAGE_INDEX: Record<Stage, number> = {
  inbox: 0, triage: 1, shortlisted: 2, contacted: 3,
  negotiating: 4, approved: 5, active: 6, archived: 7,
}

export function isValidTransition(from: Stage, to: Stage): boolean {
  if (to === 'archived') return true // can always archive
  if (from === 'archived') return false // can't un-archive
  return STAGE_INDEX[to] !== STAGE_INDEX[from] // any non-self move
}
