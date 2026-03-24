import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const { client: mockClient, seed, reset } = createStatefulDb()
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockClient }))
vi.spyOn(console, 'log').mockImplementation(() => {})

const { resolveEntityChain, enrichEntityData } = await import('@/lib/pipeline/linking')
const WS = 'ws-enrich-test'

function seedCreatorWorld() {
  seed('creator_profiles', [
    { id: 'c-1', workspace_id: WS, canonical_name: 'Alpha', primary_platform: 'instagram', primary_handle: '@alpha', bio: 'Fitness creator', is_active: true },
  ])
  seed('creator_health_scores', [
    { id: 'hs-1', creator_id: 'c-1', workspace_id: WS, score: 82, tier: 'excellent', signals_json: { mention_frequency: 80, sentiment_trend: 75 }, computed_at: new Date().toISOString() },
  ])
  seed('creator_platform_profiles', [
    { id: 'pp-1', creator_id: 'c-1', platform: 'instagram', handle: '@alpha', followers_count: 200000, engagement_rate: 4.0 },
  ])
  seed('social_mentions', [
    { id: 'm-1', workspace_id: WS, creator_handle: '@alpha', sentiment: 'positive', engagement_count: 500, published_at: new Date().toISOString(), status: 'new' },
    { id: 'm-2', workspace_id: WS, creator_handle: '@alpha', sentiment: 'neutral', engagement_count: 120, published_at: new Date().toISOString(), status: 'new' },
  ])
  seed('ad_usage_flags', [
    { id: 'af-1', workspace_id: WS, entity_type: 'creator', entity_id: 'c-1', ad_platform: 'meta', campaign_name: 'Summer', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
  ])
  seed('pipeline_boards', [
    { id: 'board-1', workspace_id: WS, name: 'Creators', scope: 'creators' },
  ])
  seed('pipeline_cards', [
    { id: 'pc-1', workspace_id: WS, board_id: 'board-1', stage: 'shortlisted', entity_type: 'creator', entity_id: 'c-1', title: 'Alpha', priority: 'high', status: 'open', score: 82 },
  ])
}

describe('resolveEntityChain — creator', () => {
  beforeEach(() => { reset(); seedCreatorWorld() })

  it('resolves health score', async () => {
    const chain = await resolveEntityChain(WS, 'creator', 'c-1')
    const health = chain.relations.find(r => r.type === 'health')
    expect(health).toBeTruthy()
    expect(health!.label).toContain('82')
    expect(health!.label).toContain('excellent')
  })

  it('resolves mentions by handle', async () => {
    const chain = await resolveEntityChain(WS, 'creator', 'c-1')
    const mentions = chain.relations.filter(r => r.type === 'mention')
    expect(mentions.length).toBe(2)
    expect(mentions[0].label).toContain('positive')
  })

  it('resolves platform profiles', async () => {
    const chain = await resolveEntityChain(WS, 'creator', 'c-1')
    const platforms = chain.relations.filter(r => r.type === 'post' && r.label.includes('instagram'))
    expect(platforms.length).toBe(1)
    expect(platforms[0].label).toContain('@alpha')
  })

  it('resolves ad flags', async () => {
    const chain = await resolveEntityChain(WS, 'creator', 'c-1')
    const ads = chain.relations.filter(r => r.type === 'ad')
    expect(ads.length).toBe(1)
    expect(ads[0].label).toContain('meta')
  })

  it('resolves pipeline cards', async () => {
    const chain = await resolveEntityChain(WS, 'creator', 'c-1')
    const cards = chain.relations.filter(r => r.type === 'pipeline_card')
    expect(cards.length).toBe(1)
    expect(cards[0].label).toContain('shortlisted')
  })

  it('root is correct', async () => {
    const chain = await resolveEntityChain(WS, 'creator', 'c-1')
    expect(chain.root).toEqual({ type: 'creator', id: 'c-1' })
  })
})

describe('resolveEntityChain — mention', () => {
  beforeEach(() => { reset(); seedCreatorWorld() })

  it('resolves creator from mention handle', async () => {
    const chain = await resolveEntityChain(WS, 'mention', 'm-1')
    const creators = chain.relations.filter(r => r.type === 'creator')
    expect(creators.length).toBe(1)
    expect(creators[0].label).toContain('Alpha')
  })
})

describe('enrichEntityData — creator (deep drill-down)', () => {
  beforeEach(() => { reset(); seedCreatorWorld() })

  it('enriches profile', async () => {
    const data = await enrichEntityData(WS, 'creator', 'c-1')
    expect(data.profile).toBeTruthy()
    expect((data.profile as Record<string, unknown>).canonical_name).toBe('Alpha')
  })

  it('enriches entity_label with name, handle, platform', async () => {
    const data = await enrichEntityData(WS, 'creator', 'c-1')
    expect(data.entity_label).toContain('Alpha')
    expect(data.entity_label).toContain('@alpha')
    expect(data.entity_label).toContain('instagram')
  })

  it('enriches health score with signals', async () => {
    const data = await enrichEntityData(WS, 'creator', 'c-1')
    expect(data.health).toBeTruthy()
    expect(data.health!.score).toBe(82)
    expect(data.health!.tier).toBe('excellent')
    expect(data.health!.signals).toHaveProperty('mention_frequency')
  })

  it('enriches platform profiles', async () => {
    const data = await enrichEntityData(WS, 'creator', 'c-1')
    expect(data.platform_profiles.length).toBe(1)
    expect(data.platform_profiles[0].platform).toBe('instagram')
    expect(data.platform_profiles[0].followers_count).toBe(200000)
  })

  it('enriches media kit', async () => {
    seed('creator_media_kits', [{
      id: 'mk-1', creator_id: 'c-1', workspace_id: WS,
      headline: 'Alpha — 200K', short_bio: 'Fitness creator',
      categories: ['fitness', 'saúde'], audience_summary: 'Mulheres 25-35',
    }])
    const data = await enrichEntityData(WS, 'creator', 'c-1')
    expect(data.media_kit).toBeTruthy()
    expect(data.media_kit!.headline).toBe('Alpha — 200K')
    expect(data.media_kit!.categories).toContain('fitness')
  })

  it('enriches recent mentions with detail', async () => {
    const data = await enrichEntityData(WS, 'creator', 'c-1')
    expect(data.recent_mentions.length).toBe(2)
    expect(data.recent_mentions[0].sentiment).toBe('positive')
  })

  it('computes sentiment aggregation', async () => {
    const data = await enrichEntityData(WS, 'creator', 'c-1')
    expect(data.sentiment).toBeTruthy()
    expect(data.sentiment!.total).toBe(2)
    expect(data.sentiment!.positive).toBe(1)
    expect(data.sentiment!.neutral).toBe(1)
    expect(typeof data.sentiment!.net_sentiment).toBe('number')
    expect(typeof data.sentiment!.avg_engagement).toBe('number')
  })

  it('groups ad flags by campaign', async () => {
    const data = await enrichEntityData(WS, 'creator', 'c-1')
    expect(data.ad_campaigns.length).toBe(1)
    expect(data.ad_campaigns[0].platform).toBe('meta')
    expect(data.ad_campaigns[0].campaign_name).toBe('Summer')
  })

  it('enriches ad flags', async () => {
    const data = await enrichEntityData(WS, 'creator', 'c-1')
    expect(data.ad_flags.length).toBe(1)
    expect(data.ad_flags[0].ad_platform).toBe('meta')
  })

  it('enriches related cards', async () => {
    const data = await enrichEntityData(WS, 'creator', 'c-1')
    expect(data.related_cards.length).toBe(1)
    expect(data.related_cards[0].board_scope).toBe('creators')
  })
})

describe('enrichEntityData — mention (deep drill-down)', () => {
  beforeEach(() => { reset(); seedCreatorWorld() })

  it('enriches mention profile with full data', async () => {
    const data = await enrichEntityData(WS, 'mention', 'm-1')
    expect(data.profile).toBeTruthy()
    expect((data.profile as Record<string, unknown>).sentiment).toBe('positive')
  })

  it('entity_label includes creator name when resolvable', async () => {
    const data = await enrichEntityData(WS, 'mention', 'm-1')
    expect(data.entity_label).toContain('Alpha')
    expect(data.entity_label).toContain('positive')
  })

  it('resolves creator health from mention', async () => {
    const data = await enrichEntityData(WS, 'mention', 'm-1')
    expect(data.health).toBeTruthy()
    expect(data.health!.score).toBe(82)
  })

  it('includes the mention itself in recent_mentions', async () => {
    const data = await enrichEntityData(WS, 'mention', 'm-1')
    expect(data.recent_mentions.length).toBe(1)
    expect(data.recent_mentions[0].id).toBe('m-1')
  })
})

describe('enrichEntityData — alert', () => {
  beforeEach(() => {
    reset()
    seed('social_alerts', [{ id: 'alert-1', workspace_id: WS, severity: 'critical', title: 'Sentiment Drop', created_at: new Date().toISOString() }])
  })

  it('enriches alert with severity and title', async () => {
    const data = await enrichEntityData(WS, 'alert', 'alert-1')
    expect(data.entity_label).toContain('critical')
    expect(data.entity_label).toContain('Sentiment Drop')
  })
})

describe('enrichEntityData — ad campaign grouping', () => {
  beforeEach(() => {
    reset()
    seed('creator_profiles', [{ id: 'c-1', workspace_id: WS, canonical_name: 'Alpha', primary_platform: 'instagram', primary_handle: '@alpha', is_active: true }])
    seed('ad_usage_flags', [
      { id: 'af-1', workspace_id: WS, entity_type: 'creator', entity_id: 'c-1', ad_platform: 'meta', campaign_name: 'Summer', ad_name: 'Reel A', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
      { id: 'af-2', workspace_id: WS, entity_type: 'creator', entity_id: 'c-1', ad_platform: 'meta', campaign_name: 'Summer', ad_name: 'Story B', status: 'paused', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
      { id: 'af-3', workspace_id: WS, entity_type: 'creator', entity_id: 'c-1', ad_platform: 'google', campaign_name: 'Winter', ad_name: 'Banner', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
    ])
    seed('pipeline_boards', [])
    seed('pipeline_cards', [])
  })

  it('groups ads by campaign', async () => {
    const data = await enrichEntityData(WS, 'creator', 'c-1')
    expect(data.ad_campaigns.length).toBe(2) // Summer (meta) + Winter (google)
  })

  it('campaign group has correct counts', async () => {
    const data = await enrichEntityData(WS, 'creator', 'c-1')
    const summer = data.ad_campaigns.find(c => c.campaign_name === 'Summer')
    expect(summer!.total_count).toBe(2)
    expect(summer!.active_count).toBe(1)
    expect(summer!.platform).toBe('meta')
    expect(summer!.ads.length).toBe(2)
  })

  it('total ad_flags matches sum of campaign ads', async () => {
    const data = await enrichEntityData(WS, 'creator', 'c-1')
    const totalFromCampaigns = data.ad_campaigns.reduce((s, c) => s + c.total_count, 0)
    expect(totalFromCampaigns).toBe(data.ad_flags.length)
  })
})

describe('enrichEntityData — post (future contract)', () => {
  beforeEach(() => { reset() })

  it('returns basic entity_label for post (no dedicated table yet)', async () => {
    const data = await enrichEntityData(WS, 'post', 'post-123')
    expect(data.entity_label).toBe('Post: post-123')
    expect(data.profile).toBeNull()
    expect(data.health).toBeNull()
    expect(data.platform_profiles).toEqual([])
    expect(data.media_kit).toBeNull()
    expect(data.sentiment).toBeNull()
    expect(data.recent_mentions).toEqual([])
  })

  it('still resolves ad_flags for post entity', async () => {
    seed('ad_usage_flags', [
      { id: 'af-post', workspace_id: WS, entity_type: 'post', entity_id: 'post-123', ad_platform: 'meta', campaign_name: 'Post Boost', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
    ])
    seed('pipeline_boards', [])
    seed('pipeline_cards', [])

    const data = await enrichEntityData(WS, 'post', 'post-123')
    expect(data.ad_flags.length).toBe(1)
    expect(data.ad_campaigns.length).toBe(1)
    expect(data.ad_campaigns[0].campaign_name).toBe('Post Boost')
  })

  it('still resolves related pipeline cards for post', async () => {
    seed('pipeline_cards', [
      { id: 'pc-post', workspace_id: WS, board_id: 'b-1', stage: 'inbox', entity_type: 'post', entity_id: 'post-123', title: 'Boosted Post', priority: 'medium', status: 'open', score: 0 },
    ])
    seed('ad_usage_flags', [])

    const data = await enrichEntityData(WS, 'post', 'post-123')
    expect(data.related_cards.length).toBe(1)
  })
})
