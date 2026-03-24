// ═══════════════════════════════════════════════════════════════════════
// lib/creators/media-kit.ts
// Domain logic for creator media kit management.
// Media kit = strategic snapshot of a creator for briefs and pitches.
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'
import { logCreator } from './observability'
import type { CreatorMediaKit, PlatformSummary, MediaKitLink } from './contracts'

/**
 * Get the media kit for a creator. Returns null if none exists.
 */
export async function getMediaKit(creatorId: string): Promise<{
  kit: CreatorMediaKit | null
  error: string | null
}> {
  const { data, error } = await db.fetchMediaKit(creatorId)
  if (error) {
    const msg = String(error)
    if (msg.includes('PGRST116') || msg.includes('0 rows')) return { kit: null, error: null }
    return { kit: null, error: msg }
  }
  return { kit: data as CreatorMediaKit, error: null }
}

/**
 * Create or update the media kit for a creator.
 */
export async function saveMediaKit(creatorId: string, workspaceId: string, input: {
  headline?: string
  short_bio?: string
  categories?: string[]
  audience_summary?: string
  platform_summary_json?: PlatformSummary[]
  links_json?: MediaKitLink[]
}): Promise<{ kit: CreatorMediaKit | null; error: string | null }> {
  const { data, error } = await db.upsertMediaKit(creatorId, workspaceId, input)
  if (error) return { kit: null, error: String(error) }

  logCreator('creator_media_kit_updated', {
    workspace_id: workspaceId,
    data: { creator_id: creatorId },
  })

  return { kit: data as CreatorMediaKit, error: null }
}

/**
 * Auto-generate a media kit from platform profiles and health data.
 * Fills in what can be computed; user can then edit.
 */
export async function generateMediaKit(creatorId: string, workspaceId: string): Promise<{
  kit: CreatorMediaKit | null
  error: string | null
}> {
  // Fetch creator + platform profiles
  const { data: creator, error: cErr } = await db.fetchCreatorById(creatorId, workspaceId)
  if (cErr || !creator) return { kit: null, error: cErr ? String(cErr) : 'creator_not_found' }

  const { data: platforms } = await db.fetchPlatformProfiles(creatorId)
  const profiles = (platforms ?? []) as Array<{
    platform: string; handle: string; followers_count: number; engagement_rate: number
  }>

  const c = creator as { canonical_name: string; bio: string | null; primary_handle: string }

  // Build platform summary
  const platformSummary: PlatformSummary[] = profiles.map(p => ({
    platform: p.platform as PlatformSummary['platform'],
    handle: p.handle,
    followers: p.followers_count ?? 0,
    engagement_rate: p.engagement_rate ?? 0,
  }))

  const totalFollowers = platformSummary.reduce((s, p) => s + p.followers, 0)
  const avgEngRate = platformSummary.length > 0
    ? platformSummary.reduce((s, p) => s + p.engagement_rate, 0) / platformSummary.length
    : 0

  const headline = `${c.canonical_name} — ${formatFollowers(totalFollowers)} seguidores`
  const shortBio = c.bio ?? `Creator ativo em ${platformSummary.map(p => p.platform).join(', ')}.`
  const audienceSummary = `${formatFollowers(totalFollowers)} seguidores totais · ${avgEngRate.toFixed(1)}% engajamento médio · ${platformSummary.length} plataforma(s)`

  return saveMediaKit(creatorId, workspaceId, {
    headline,
    short_bio: shortBio,
    audience_summary: audienceSummary,
    platform_summary_json: platformSummary,
    links_json: [],
  })
}

function formatFollowers(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}
