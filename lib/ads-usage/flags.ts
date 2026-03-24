// ═══════════════════════════════════════════════════════════════════════
// lib/ads-usage/flags.ts — Ad usage flag domain logic
// Operational layer: link entities (creator/mention/post) to ad usage.
// NOT a duplication of Block 1 ads engine — reads existing ad context.
// ═══════════════════════════════════════════════════════════════════════

import * as db from '@/lib/pipeline/db'
import { logAds } from './observability'
import type { AdUsageFlag } from '@/lib/pipeline/contracts'

export async function listAdFlags(wsId: string, entityType?: string): Promise<{
  flags: AdUsageFlag[]; error: string | null
}> {
  const { data, error } = await db.fetchAdFlags(wsId, entityType)
  if (error) return { flags: [], error: String(error) }
  logAds('ads_monitor_loaded', { workspace_id: wsId, data: { count: (data ?? []).length } })
  return { flags: (data ?? []) as AdUsageFlag[], error: null }
}

export async function getAdFlag(id: string, wsId: string): Promise<{
  flag: AdUsageFlag | null; error: string | null
}> {
  const { data, error } = await db.fetchAdFlagById(id, wsId)
  if (error) return { flag: null, error: String(error) }
  return { flag: data as AdUsageFlag, error: null }
}

// ── Enriched ad detail with entity context ───────────────────────────

export type AdEntityContext = {
  entity_label: string
  entity_profile: Record<string, unknown> | null
  health_score: number | null
  health_tier: string | null
}

export type EnrichedAdDetail = {
  flag: AdUsageFlag
  entity_context: AdEntityContext
  sibling_ads: AdUsageFlag[]        // other ads for same entity
  campaign_summary: { total_ads: number; active_ads: number; platforms: string[] }
}

export async function getEnrichedAdDetail(id: string, wsId: string): Promise<{
  detail: EnrichedAdDetail | null; error: string | null
}> {
  const { data, error } = await db.fetchAdFlagById(id, wsId)
  if (error || !data) return { detail: null, error: error ? String(error) : 'not_found' }
  const flag = data as AdUsageFlag

  // Resolve entity context
  const entityContext = await resolveAdEntityContext(wsId, flag.entity_type, flag.entity_id)

  // Sibling ads (same entity, different ad)
  const { data: siblings } = await db.fetchAdFlagsForEntity(wsId, flag.entity_type, flag.entity_id)
  const siblingAds = ((siblings ?? []) as AdUsageFlag[]).filter(s => s.id !== flag.id)

  // Campaign summary across all entity's ads
  const allAds = [flag, ...siblingAds]
  const campaignSummary = {
    total_ads: allAds.length,
    active_ads: allAds.filter(a => a.status === 'active').length,
    platforms: [...new Set(allAds.map(a => a.ad_platform))],
  }

  logAds('ad_detail_enriched', { workspace_id: wsId, data: { id, entity_type: flag.entity_type, siblings: siblingAds.length } })

  return { detail: { flag, entity_context: entityContext, sibling_ads: siblingAds, campaign_summary: campaignSummary }, error: null }
}

async function resolveAdEntityContext(wsId: string, entityType: string, entityId: string): Promise<AdEntityContext> {
  const ctx: AdEntityContext = { entity_label: `${entityType}: ${entityId}`, entity_profile: null, health_score: null, health_tier: null }

  const supabase = (await import('@/lib/pipeline/admin')).getAdmin()

  if (entityType === 'creator') {
    const { data: profile } = await supabase.from('creator_profiles')
      .select('canonical_name, display_name, primary_handle, primary_platform')
      .eq('workspace_id', wsId).eq('id', entityId).single()
    if (profile) {
      const p = profile as Record<string, unknown>
      ctx.entity_label = `${p.display_name ?? p.canonical_name} · @${p.primary_handle} · ${p.primary_platform}`
      ctx.entity_profile = p
    }

    const { data: healthRows } = await supabase.from('creator_health_scores')
      .select('score, tier').eq('creator_id', entityId).eq('workspace_id', wsId)
      .order('computed_at', { ascending: false }).limit(1)
    const h = ((healthRows ?? []) as Array<Record<string, unknown>>)[0]
    if (h) { ctx.health_score = h.score as number; ctx.health_tier = h.tier as string }
  }

  if (entityType === 'mention') {
    const { data: mention } = await supabase.from('social_mentions')
      .select('sentiment, engagement_count, creator_handle, caption')
      .eq('id', entityId).eq('workspace_id', wsId).single()
    if (mention) {
      const m = mention as Record<string, unknown>
      ctx.entity_label = `Menção ${m.sentiment} · @${m.creator_handle ?? 'unknown'} · eng:${m.engagement_count}`
      ctx.entity_profile = m
    }
  }

  if (entityType === 'post') {
    ctx.entity_label = `Post: ${entityId}`
  }

  return ctx
}

export async function linkAdUsage(wsId: string, input: {
  entity_type: string; entity_id: string; ad_platform?: string
  external_ad_id?: string; campaign_name?: string; adset_name?: string
  ad_name?: string; status?: string; metadata_json?: Record<string, unknown>
}): Promise<{ flag: AdUsageFlag | null; error: string | null }> {
  const { data, error } = await db.insertAdFlag({ workspace_id: wsId, ...input })
  if (error) return { flag: null, error: String(error) }
  logAds('ad_usage_linked', { workspace_id: wsId, data: { entity_type: input.entity_type, entity_id: input.entity_id } })
  return { flag: data as AdUsageFlag, error: null }
}

export async function unlinkAdUsage(id: string, wsId: string): Promise<{ error: string | null }> {
  const { error } = await db.deleteAdFlag(id, wsId)
  if (error) return { error: String(error) }
  logAds('ad_usage_unlinked', { workspace_id: wsId, data: { id } })
  return { error: null }
}
