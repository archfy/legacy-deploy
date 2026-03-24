// ═══════════════════════════════════════════════════════════════════════
// lib/creators/db.ts
// Typed Supabase helpers for Creator Intelligence.
// Single cast point — all `as` casts concentrated here.
// ═══════════════════════════════════════════════════════════════════════

import { createAdminClient } from '@/lib/supabase/admin'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type BroadClient = { from: (table: string) => any; rpc: (fn: string, params: Record<string, unknown>) => any }

export function db(): BroadClient {
  return createAdminClient() as unknown as BroadClient
}

// ── Creator Profiles ─────────────────────────────────────────────────

export async function fetchCreators(workspaceId: string, opts?: { is_active?: boolean; platform?: string; limit?: number; offset?: number }) {
  let q = db()
    .from('creator_profiles')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('updated_at', { ascending: false })

  if (opts?.is_active !== undefined) q = q.eq('is_active', opts.is_active)
  if (opts?.platform) q = q.eq('primary_platform', opts.platform)
  if (opts?.limit) q = q.limit(opts.limit)
  if (opts?.offset) q = q.range(opts.offset, opts.offset + (opts.limit ?? 50) - 1)

  return q
}

export async function fetchCreatorById(id: string, workspaceId: string) {
  return db()
    .from('creator_profiles')
    .select('*')
    .eq('id', id)
    .eq('workspace_id', workspaceId)
    .single()
}

export async function createCreator(workspaceId: string, data: {
  canonical_name: string
  primary_platform: string
  primary_handle: string
  display_name?: string
  avatar_url?: string
  bio?: string
  country?: string
  language?: string
}) {
  return db()
    .from('creator_profiles')
    .insert({ workspace_id: workspaceId, ...data })
    .select()
    .single()
}

export async function updateCreator(id: string, workspaceId: string, data: Record<string, unknown>) {
  return db()
    .from('creator_profiles')
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('workspace_id', workspaceId)
    .select()
    .single()
}

// ── Platform Profiles ────────────────────────────────────────────────

export async function fetchPlatformProfiles(creatorId: string) {
  return db()
    .from('creator_platform_profiles')
    .select('*')
    .eq('creator_id', creatorId)
    .order('followers_count', { ascending: false })
}

export async function upsertPlatformProfile(creatorId: string, data: {
  platform: string
  handle: string
  external_creator_id?: string
  display_name?: string
  followers_count?: number
  engagement_rate?: number
  avg_views?: number
  avg_likes?: number
  avg_comments?: number
  raw_payload?: Record<string, unknown>
}) {
  return db()
    .from('creator_platform_profiles')
    .upsert(
      { creator_id: creatorId, ...data, updated_at: new Date().toISOString() },
      { onConflict: 'creator_id,platform,handle' },
    )
    .select()
    .single()
}

// ── Health Scores ────────────────────────────────────────────────────

export async function fetchLatestHealthScore(creatorId: string, workspaceId: string) {
  return db()
    .from('creator_health_scores')
    .select('*')
    .eq('creator_id', creatorId)
    .eq('workspace_id', workspaceId)
    .order('computed_at', { ascending: false })
    .limit(1)
    .single()
}

export async function fetchHealthScores(workspaceId: string, opts?: { tier?: string; limit?: number }) {
  let q = db()
    .from('creator_health_scores')
    .select('*, creator_profiles(*)')
    .eq('workspace_id', workspaceId)
    .order('score', { ascending: false })

  if (opts?.tier) q = q.eq('tier', opts.tier)
  if (opts?.limit) q = q.limit(opts.limit)
  return q
}

export async function insertHealthScore(data: {
  creator_id: string
  workspace_id: string
  score: number
  tier: string
  signals_json: Record<string, unknown>
}) {
  return db()
    .from('creator_health_scores')
    .insert({ ...data, computed_at: new Date().toISOString() })
    .select()
    .single()
}

// ── Media Kits ───────────────────────────────────────────────────────

export async function fetchMediaKit(creatorId: string) {
  return db()
    .from('creator_media_kits')
    .select('*')
    .eq('creator_id', creatorId)
    .single()
}

export async function upsertMediaKit(creatorId: string, workspaceId: string, data: {
  headline?: string
  short_bio?: string
  categories?: string[]
  audience_summary?: string
  platform_summary_json?: unknown[]
  links_json?: unknown[]
}) {
  return db()
    .from('creator_media_kits')
    .upsert(
      { creator_id: creatorId, workspace_id: workspaceId, ...data, updated_at: new Date().toISOString() },
      { onConflict: 'creator_id' },
    )
    .select()
    .single()
}

// ── Campaign Briefs ──────────────────────────────────────────────────

export async function fetchBriefs(workspaceId: string, status?: string) {
  let q = db()
    .from('campaign_briefs')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })

  if (status) q = q.eq('status', status)
  return q
}

export async function fetchBriefById(id: string, workspaceId: string) {
  return db()
    .from('campaign_briefs')
    .select('*')
    .eq('id', id)
    .eq('workspace_id', workspaceId)
    .single()
}

export async function createBrief(workspaceId: string, data: {
  name: string
  objective?: string
  target_audience?: string
  platforms?: string[]
  categories?: string[]
  tone?: string
  budget_range?: string
  must_have?: string
  nice_to_have?: string
  status?: string
}) {
  return db()
    .from('campaign_briefs')
    .insert({ workspace_id: workspaceId, ...data })
    .select()
    .single()
}

export async function updateBrief(id: string, workspaceId: string, data: Record<string, unknown>) {
  return db()
    .from('campaign_briefs')
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('workspace_id', workspaceId)
    .select()
    .single()
}

// ── Creator Matches ──────────────────────────────────────────────────

export async function fetchMatchesByBrief(briefId: string, workspaceId: string) {
  return db()
    .from('creator_matches')
    .select('*, creator_profiles(*)')
    .eq('brief_id', briefId)
    .eq('workspace_id', workspaceId)
    .order('score', { ascending: false })
}

export async function upsertMatch(data: {
  workspace_id: string
  brief_id: string
  creator_id: string
  score: number
  reasons_json: unknown[]
}) {
  return db()
    .from('creator_matches')
    .upsert(
      { ...data, computed_at: new Date().toISOString() },
      { onConflict: 'brief_id,creator_id' },
    )
    .select()
    .single()
}

export async function deleteMatchesByBrief(briefId: string) {
  return db()
    .from('creator_matches')
    .delete()
    .eq('brief_id', briefId)
}

// ── Cross-domain queries (mentions/watchlists for signals) ───────────

export async function fetchMentionSignals(workspaceId: string, creatorHandle: string, daysBefore = 30) {
  const since = new Date(Date.now() - daysBefore * 86400000).toISOString()
  return db()
    .from('social_mentions')
    .select('id, sentiment, engagement_count, published_at, status')
    .eq('workspace_id', workspaceId)
    .eq('creator_handle', creatorHandle)
    .gte('published_at', since)
    .order('published_at', { ascending: false })
}

export async function fetchAlertSignals(workspaceId: string, _creatorHandle: string, daysBefore = 30) {
  const since = new Date(Date.now() - daysBefore * 86400000).toISOString()
  // Fetch all alerts for workspace in time window; creator-level filtering done in application layer
  // (.like on jsonb path is fragile and not supported by all clients)
  return db()
    .from('social_alerts')
    .select('id, severity, created_at, payload')
    .eq('workspace_id', workspaceId)
    .gte('created_at', since)
}

export async function fetchWatchlistPresence(workspaceId: string, creatorHandle: string) {
  return db()
    .from('social_watch_creators')
    .select('id, watchlist_id, is_active')
    .eq('handle', creatorHandle)
    .eq('is_active', true)
}
