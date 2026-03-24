// ═══════════════════════════════════════════════════════════════════════
// lib/creators/profile.ts
// Domain logic for creator profile management.
// Creators = strategic/intelligence layer (not operational/influencers).
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'
import { logCreator } from './observability'
import type { CreatorProfile, CreatorPlatformProfile } from './contracts'

export type CreatorWithPlatforms = CreatorProfile & {
  platform_profiles: CreatorPlatformProfile[]
}

/**
 * List creators for a workspace with optional filters.
 */
export async function listCreators(workspaceId: string, opts?: {
  is_active?: boolean
  platform?: string
  limit?: number
  offset?: number
}): Promise<{ creators: CreatorProfile[]; error: string | null }> {
  const { data, error } = await db.fetchCreators(workspaceId, opts)
  if (error) return { creators: [], error: String(error) }
  return { creators: (data ?? []) as CreatorProfile[], error: null }
}

/**
 * Get a single creator with all platform profiles.
 */
export async function getCreatorDetail(id: string, workspaceId: string): Promise<{
  creator: CreatorWithPlatforms | null
  error: string | null
}> {
  const { data: profile, error: pErr } = await db.fetchCreatorById(id, workspaceId)
  if (pErr || !profile) return { creator: null, error: pErr ? String(pErr) : 'not_found' }

  const { data: platforms } = await db.fetchPlatformProfiles(id)
  const creator: CreatorWithPlatforms = {
    ...(profile as CreatorProfile),
    platform_profiles: (platforms ?? []) as CreatorPlatformProfile[],
  }

  return { creator, error: null }
}

/**
 * Create a new creator profile.
 */
export async function createCreatorProfile(workspaceId: string, input: {
  canonical_name: string
  primary_platform: string
  primary_handle: string
  display_name?: string
  avatar_url?: string
  bio?: string
  country?: string
  language?: string
}): Promise<{ creator: CreatorProfile | null; error: string | null }> {
  const { data, error } = await db.createCreator(workspaceId, input)
  if (error) {
    const msg = String(error)
    if (msg.includes('unique') || msg.includes('duplicate')) {
      return { creator: null, error: 'duplicate' }
    }
    return { creator: null, error: msg }
  }

  logCreator('creator_profile_created', {
    workspace_id: workspaceId,
    data: { handle: input.primary_handle, platform: input.primary_platform },
  })

  return { creator: data as CreatorProfile, error: null }
}

/**
 * Update an existing creator profile.
 */
export async function updateCreatorProfile(id: string, workspaceId: string, changes: Record<string, unknown>): Promise<{
  creator: CreatorProfile | null
  error: string | null
}> {
  const { data, error } = await db.updateCreator(id, workspaceId, changes)
  if (error) return { creator: null, error: String(error) }
  return { creator: data as CreatorProfile, error: null }
}

/**
 * Add or update a platform profile for a creator.
 */
export async function syncPlatformProfile(creatorId: string, input: {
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
}): Promise<{ profile: CreatorPlatformProfile | null; error: string | null }> {
  const { data, error } = await db.upsertPlatformProfile(creatorId, input)
  if (error) return { profile: null, error: String(error) }
  return { profile: data as CreatorPlatformProfile, error: null }
}
