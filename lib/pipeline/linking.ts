// ═══════════════════════════════════════════════════════════════════════
// lib/pipeline/linking.ts — Cross-block entity linking
//
// Resolves entity chains across blocks:
//   creator ↔ mention (via handle in social_mentions)
//   creator ↔ post (via creator_handle)
//   post ↔ ad_usage (via ad_usage_flags)
//   mention ↔ pipeline_card, creator ↔ pipeline_card
//
// Enriches card detail with live data from Social Listening & Creators.
// ═══════════════════════════════════════════════════════════════════════

import * as pipelineDb from './db'
import { logPipeline } from './observability'
import type { PipelineCard, AdUsageFlag } from './contracts'
import { getAdmin } from './admin'

function db() { return getAdmin() }

// ── Entity chain resolution ──────────────────────────────────────────

export type EntityRelation = {
  type: string       // 'creator' | 'mention' | 'post' | 'ad' | 'health' | 'pipeline_card'
  id: string
  label: string
  data: Record<string, unknown>
}

export type EntityChain = {
  root: { type: string; id: string }
  relations: EntityRelation[]
}

/**
 * Resolve the full entity chain for a given entity.
 * Traverses Social Listening, Creators, and Ads Usage to find all related entities.
 */
export async function resolveEntityChain(wsId: string, entityType: string, entityId: string): Promise<EntityChain> {
  const chain: EntityChain = { root: { type: entityType, id: entityId }, relations: [] }

  if (entityType === 'creator') {
    await resolveCreatorChain(wsId, entityId, chain)
  } else if (entityType === 'mention') {
    await resolveMentionChain(wsId, entityId, chain)
  } else if (entityType === 'post') {
    await resolvePostChain(wsId, entityId, chain)
  }

  // Ad flags for any entity type
  const { data: adFlags } = await pipelineDb.fetchAdFlagsForEntity(wsId, entityType, entityId)
  for (const f of (adFlags ?? []) as AdUsageFlag[]) {
    chain.relations.push({
      type: 'ad', id: f.id,
      label: [f.ad_platform, f.campaign_name, f.ad_name].filter(Boolean).join(' · '),
      data: f as unknown as Record<string, unknown>,
    })
  }

  // Pipeline cards for this entity across all boards
  const cards = await findCardsForEntity(wsId, entityType, entityId)
  for (const c of cards) {
    chain.relations.push({
      type: 'pipeline_card', id: c.id, label: `${c.stage}: ${c.title}`,
      data: { stage: c.stage, priority: c.priority, score: c.score },
    })
  }

  logPipeline('entity_chain_resolved', {
    workspace_id: wsId,
    data: { entity_type: entityType, entity_id: entityId, relations_count: chain.relations.length },
  })

  return chain
}

async function resolveCreatorChain(wsId: string, entityId: string, chain: EntityChain) {
  // 1. Creator profile from Creators block
  const { data: profile } = await db().from('creator_profiles')
    .select('*').eq('workspace_id', wsId).eq('id', entityId).single()
  if (profile) {
    const handle = (profile as Record<string, unknown>).primary_handle as string

    // 2. Health score
    const { data: health } = await db().from('creator_health_scores')
      .select('*').eq('creator_id', entityId).eq('workspace_id', wsId)
      .order('computed_at', { ascending: false }).limit(1)
    const healthRow = ((health ?? []) as Array<Record<string, unknown>>)[0]
    if (healthRow) {
      chain.relations.push({
        type: 'health', id: String(healthRow.id),
        label: `Health: ${healthRow.score}/100 (${healthRow.tier})`,
        data: { score: healthRow.score, tier: healthRow.tier, signals: healthRow.signals_json },
      })
    }

    // 3. Mentions by creator handle
    const { data: mentions } = await db().from('social_mentions')
      .select('id, sentiment, engagement_count, published_at')
      .eq('workspace_id', wsId).eq('creator_handle', handle)
      .order('published_at', { ascending: false }).limit(5)
    for (const m of (mentions ?? []) as Array<Record<string, unknown>>) {
      chain.relations.push({
        type: 'mention', id: String(m.id),
        label: `Menção ${m.sentiment} · eng:${m.engagement_count}`,
        data: m,
      })
    }

    // 4. Platform profiles
    const { data: platforms } = await db().from('creator_platform_profiles')
      .select('platform, handle, followers_count, engagement_rate')
      .eq('creator_id', entityId)
    for (const p of (platforms ?? []) as Array<Record<string, unknown>>) {
      chain.relations.push({
        type: 'post', id: `${p.platform}-${p.handle}`,
        label: `${p.platform}: @${p.handle} · ${p.followers_count} seg`,
        data: p,
      })
    }
  }
}

async function resolveMentionChain(wsId: string, entityId: string, chain: EntityChain) {
  // 1. Mention data
  const { data: mention } = await db().from('social_mentions')
    .select('*').eq('id', entityId).eq('workspace_id', wsId).single()
  if (mention) {
    const m = mention as Record<string, unknown>
    const handle = m.creator_handle as string | null

    // 2. Find creator by handle
    if (handle) {
      const { data: creators } = await db().from('creator_profiles')
        .select('id, canonical_name, primary_handle').eq('workspace_id', wsId).eq('primary_handle', handle)
      for (const c of (creators ?? []) as Array<Record<string, unknown>>) {
        chain.relations.push({
          type: 'creator', id: String(c.id),
          label: `Creator: ${c.canonical_name}`,
          data: c,
        })
      }
    }
  }
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function resolvePostChain(_wsId: string, _entityId: string, _chain: EntityChain) {
  // Posts: ad flags resolved generically in resolveEntityChain. No additional traversal.
}

// ── Deep entity enrichment for card detail ───────────────────────────

export type PlatformProfileSummary = {
  platform: string; handle: string; followers_count: number; engagement_rate: number
}

export type MediaKitSummary = {
  headline: string | null; short_bio: string | null
  categories: string[]; audience_summary: string | null
}

export type SentimentAggregation = {
  total: number; positive: number; negative: number; neutral: number
  net_sentiment: number // (positive - negative) / total
  avg_engagement: number
  trend: 'improving' | 'declining' | 'stable' | 'insufficient_data'
}

export type MentionDetail = {
  id: string; sentiment: string; engagement_count: number
  published_at: string; caption?: string; source_url?: string
  creator_handle?: string
}

export type AdCampaignGroup = {
  campaign_name: string; platform: string
  ads: Array<{ id: string; ad_name: string | null; adset_name: string | null; status: string; observed_at: string }>
  active_count: number; total_count: number
}

export type EnrichedEntityData = {
  // Core identity
  profile: Record<string, unknown> | null
  entity_label: string // human-readable summary ("Alpha Creator · @alpha · Instagram")

  // Creator-specific (null for non-creators)
  health: { score: number; tier: string; signals: Record<string, unknown> } | null
  platform_profiles: PlatformProfileSummary[]
  media_kit: MediaKitSummary | null
  sentiment: SentimentAggregation | null

  // Mentions (for creator: by handle; for mention entity: the mention itself + context)
  recent_mentions: MentionDetail[]

  // Ads grouped by campaign
  ad_campaigns: AdCampaignGroup[]
  ad_flags: AdUsageFlag[]

  // Cross-board presence
  related_cards: Array<{ id: string; stage: string; title: string; board_scope: string }>
}

/**
 * Deep enrichment: pulls live data from Social Listening, Creators, and Ads
 * to build a rich contextual picture for the card detail drawer.
 */
export async function enrichEntityData(wsId: string, entityType: string, entityId: string): Promise<EnrichedEntityData> {
  const enriched: EnrichedEntityData = {
    profile: null, entity_label: `${entityType}: ${entityId}`,
    health: null, platform_profiles: [], media_kit: null, sentiment: null,
    recent_mentions: [], ad_campaigns: [], ad_flags: [],
    related_cards: [],
  }

  if (entityType === 'creator') {
    await enrichCreator(wsId, entityId, enriched)
  } else if (entityType === 'mention') {
    await enrichMention(wsId, entityId, enriched)
  } else if (entityType === 'post') {
    await enrichPost(wsId, entityId, enriched)
  } else if (entityType === 'alert') {
    await enrichAlert(wsId, entityId, enriched)
  }

  // Ad flags + campaign grouping for ALL entity types
  const { data: adFlags } = await pipelineDb.fetchAdFlagsForEntity(wsId, entityType, entityId)
  enriched.ad_flags = (adFlags ?? []) as AdUsageFlag[]
  enriched.ad_campaigns = groupByCampaign(enriched.ad_flags)

  // Related cards across boards
  const cards = await findCardsForEntity(wsId, entityType, entityId)
  const allBoards = await pipelineDb.fetchBoards(wsId)
  const boardMap: Record<string, string> = {}
  for (const b of ((allBoards.data ?? []) as Array<{ id: string; scope: string }>)) boardMap[b.id] = b.scope
  enriched.related_cards = cards.map(c => ({
    id: c.id, stage: c.stage, title: c.title, board_scope: boardMap[c.board_id] ?? 'unknown',
  }))

  return enriched
}

// ── Creator deep drill-down ──────────────────────────────────────────

async function enrichCreator(wsId: string, entityId: string, enriched: EnrichedEntityData) {
  // 1. Profile
  const { data: profile } = await db().from('creator_profiles')
    .select('*').eq('workspace_id', wsId).eq('id', entityId).single()
  if (!profile) return
  const p = profile as Record<string, unknown>
  enriched.profile = p
  enriched.entity_label = `${p.display_name ?? p.canonical_name} · @${p.primary_handle} · ${p.primary_platform}`

  // 2. Health score with signals
  const { data: healthRows } = await db().from('creator_health_scores')
    .select('score, tier, signals_json').eq('creator_id', entityId).eq('workspace_id', wsId)
    .order('computed_at', { ascending: false }).limit(1)
  const h = ((healthRows ?? []) as Array<Record<string, unknown>>)[0]
  if (h) enriched.health = { score: h.score as number, tier: h.tier as string, signals: (h.signals_json ?? {}) as Record<string, unknown> }

  // 3. Platform profiles
  const { data: platforms } = await db().from('creator_platform_profiles')
    .select('platform, handle, followers_count, engagement_rate').eq('creator_id', entityId)
  enriched.platform_profiles = (platforms ?? []) as PlatformProfileSummary[]

  // 4. Media kit
  const { data: kitRows } = await db().from('creator_media_kits')
    .select('headline, short_bio, categories, audience_summary').eq('creator_id', entityId).limit(1)
  const kit = ((kitRows ?? []) as Array<Record<string, unknown>>)[0]
  if (kit) {
    enriched.media_kit = {
      headline: kit.headline as string | null,
      short_bio: kit.short_bio as string | null,
      categories: (kit.categories ?? []) as string[],
      audience_summary: kit.audience_summary as string | null,
    }
  }

  // 5. Mentions + sentiment aggregation
  const handle = p.primary_handle as string
  const { data: mentions } = await db().from('social_mentions')
    .select('id, sentiment, engagement_count, published_at, caption, source_url, creator_handle')
    .eq('workspace_id', wsId).eq('creator_handle', handle)
    .order('published_at', { ascending: false }).limit(10)
  enriched.recent_mentions = (mentions ?? []) as MentionDetail[]
  enriched.sentiment = computeSentimentAgg(enriched.recent_mentions)
}

// ── Mention deep drill-down ──────────────────────────────────────────

async function enrichMention(wsId: string, entityId: string, enriched: EnrichedEntityData) {
  const { data: mention } = await db().from('social_mentions')
    .select('*').eq('id', entityId).eq('workspace_id', wsId).single()
  if (!mention) return
  const m = mention as Record<string, unknown>
  enriched.profile = m
  enriched.entity_label = `Menção ${m.sentiment} · @${m.creator_handle ?? 'unknown'}`

  enriched.recent_mentions = [{
    id: m.id as string, sentiment: m.sentiment as string,
    engagement_count: m.engagement_count as number,
    published_at: m.published_at as string,
    caption: m.caption as string | undefined,
    source_url: m.source_url as string | undefined,
    creator_handle: m.creator_handle as string | undefined,
  }]

  // Resolve the creator who posted this mention
  const handle = m.creator_handle as string | null
  if (handle) {
    const { data: creator } = await db().from('creator_profiles')
      .select('id, canonical_name, primary_handle, primary_platform')
      .eq('workspace_id', wsId).eq('primary_handle', handle).single()
    if (creator) {
      const c = creator as Record<string, unknown>
      enriched.entity_label = `Menção ${m.sentiment} por ${c.canonical_name} · @${handle}`

      // Pull creator health for context
      const { data: healthRows } = await db().from('creator_health_scores')
        .select('score, tier').eq('creator_id', c.id as string).eq('workspace_id', wsId)
        .order('computed_at', { ascending: false }).limit(1)
      const h = ((healthRows ?? []) as Array<Record<string, unknown>>)[0]
      if (h) enriched.health = { score: h.score as number, tier: h.tier as string, signals: {} }
    }
  }
}

// ── Post drill-down (FUTURE CONTRACT) ────────────────────────────────
// Posts don't have a dedicated table yet. When social_posts or equivalent
// is created in a future wave, this function should:
//   1. Fetch post data (caption, media_url, platform, engagement metrics)
//   2. Resolve creator via post.creator_handle → creator_profiles
//   3. Pull creator health for context
//   4. Set entity_label = "Post by {creator} · {platform} · {date}"
//   5. Add post.caption to enriched.recent_mentions as context
// Until then: entity_label is set from entityId only.

async function enrichPost(_wsId: string, entityId: string, enriched: EnrichedEntityData) {
  enriched.entity_label = `Post: ${entityId}`
}

// ── Alert drill-down ─────────────────────────────────────────────────

async function enrichAlert(wsId: string, entityId: string, enriched: EnrichedEntityData) {
  const { data: alert } = await db().from('social_alerts')
    .select('*').eq('id', entityId).eq('workspace_id', wsId).single()
  if (alert) {
    const a = alert as Record<string, unknown>
    enriched.profile = a
    enriched.entity_label = `Alerta ${a.severity} · ${(a.title as string) ?? entityId}`
  }
}

// ── Sentiment aggregation ────────────────────────────────────────────

function computeSentimentAgg(mentions: MentionDetail[]): SentimentAggregation | null {
  if (mentions.length === 0) return null
  const total = mentions.length
  const positive = mentions.filter(m => m.sentiment === 'positive').length
  const negative = mentions.filter(m => m.sentiment === 'negative').length
  const neutral = total - positive - negative
  const net_sentiment = total > 0 ? Math.round(((positive - negative) / total) * 100) / 100 : 0
  const avg_engagement = Math.round(mentions.reduce((s, m) => s + m.engagement_count, 0) / total)

  let trend: SentimentAggregation['trend'] = 'insufficient_data'
  if (mentions.length >= 4) {
    const half = Math.floor(mentions.length / 2)
    const recentPos = mentions.slice(0, half).filter(m => m.sentiment === 'positive').length / half
    const olderPos = mentions.slice(half).filter(m => m.sentiment === 'positive').length / (mentions.length - half)
    if (recentPos > olderPos + 0.1) trend = 'improving'
    else if (recentPos < olderPos - 0.1) trend = 'declining'
    else trend = 'stable'
  }

  return { total, positive, negative, neutral, net_sentiment, avg_engagement, trend }
}

// ── Ad campaign grouping ─────────────────────────────────────────────

function groupByCampaign(flags: AdUsageFlag[]): AdCampaignGroup[] {
  const map = new Map<string, AdCampaignGroup>()
  for (const f of flags) {
    const key = `${f.ad_platform}:${f.campaign_name ?? 'unnamed'}`
    if (!map.has(key)) {
      map.set(key, {
        campaign_name: f.campaign_name ?? 'Campanha sem nome',
        platform: f.ad_platform,
        ads: [],
        active_count: 0, total_count: 0,
      })
    }
    const group = map.get(key)!
    group.ads.push({ id: f.id, ad_name: f.ad_name, adset_name: f.adset_name, status: f.status, observed_at: f.observed_at })
    group.total_count++
    if (f.status === 'active') group.active_count++
  }
  return Array.from(map.values())
}

// ── Basic helpers (preserved) ────────────────────────────────────────

export async function findCardsForEntity(wsId: string, entityType: string, entityId: string): Promise<PipelineCard[]> {
  const { data } = await pipelineDb.fetchCardsByEntity(wsId, entityType, entityId)
  return (data ?? []) as PipelineCard[]
}

export async function findAdFlagsForEntity(wsId: string, entityType: string, entityId: string) {
  const { data } = await pipelineDb.fetchAdFlagsForEntity(wsId, entityType, entityId)
  return (data ?? []) as Array<Record<string, unknown>>
}

export async function ensureCardForEntity(
  wsId: string, boardId: string, entityType: string, entityId: string,
  title: string, subtitle?: string, score?: number,
): Promise<{ card: PipelineCard | null; created: boolean; error: string | null }> {
  const { data: existingCards } = await pipelineDb.fetchCards(boardId)
  const existing = ((existingCards ?? []) as PipelineCard[]).find(
    c => c.entity_type === entityType && c.entity_id === entityId,
  )
  if (existing) return { card: existing, created: false, error: null }

  const { data, error } = await pipelineDb.createCard({
    workspace_id: wsId, board_id: boardId, entity_type: entityType,
    entity_id: entityId, title, subtitle, score: score ?? 0,
  })
  if (error) return { card: null, created: false, error: String(error) }

  await pipelineDb.insertCardEvent({
    workspace_id: wsId, card_id: (data as PipelineCard).id,
    event_type: 'linked', to_stage: 'inbox',
    payload_json: { entity_type: entityType, entity_id: entityId },
  })

  logPipeline('pipeline_card_created', {
    workspace_id: wsId,
    data: { entity_type: entityType, entity_id: entityId, via: 'linking' },
  })

  return { card: data as PipelineCard, created: true, error: null }
}
