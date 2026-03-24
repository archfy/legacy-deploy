// ═══════════════════════════════════════════════════════════════════════
// Creator Intelligence — Stateful Lifecycle Tests
//
// Uses stateful mock DB to prove the FULL creator lifecycle:
//   Flow G: Create creator → persist → fetch → verify fields
//   Flow H: Compute health score from social signals → persist → verify tier
//   Flow I: Create brief → compute matching → assert ranked scores in DB
//   Flow J: Media kit auto-generation from platform profiles
//   Flow K: Sentiment enrichment aggregation
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

// ═══ Mock DB layer ═══

const { client: mockClient, seed, dump, reset } = createStatefulDb()

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => mockClient,
}))

// Suppress console.log from observability
vi.spyOn(console, 'log').mockImplementation(() => {})

// ═══ Import domain modules AFTER mock ═══

const { listCreators, createCreatorProfile, syncPlatformProfile } = await import('@/lib/creators/profile')
const { computeHealthScore, getLatestHealth } = await import('@/lib/creators/health')
const { saveMediaKit, getMediaKit, generateMediaKit } = await import('@/lib/creators/media-kit')
const { createCampaignBrief, listBriefs, getBrief } = await import('@/lib/creators/campaign-brief')
const { computeMatches, getMatches } = await import('@/lib/creators/matching')
const { aggregateSentiment } = await import('@/lib/creators/sentiment-enrichment')
const { tierFromScore } = await import('@/lib/creators/contracts')

// ═══ Seed data ═══

const WS_ID = 'ws-test-creator-001'

function seedSocialSignals() {
  // Simulate social_mentions for creator handle @creator_alpha
  const now = Date.now()
  const mentions = []
  for (let i = 0; i < 12; i++) {
    mentions.push({
      id: `mention-${i}`,
      workspace_id: WS_ID,
      creator_handle: '@creator_alpha',
      sentiment: i < 7 ? 'positive' : i < 10 ? 'neutral' : 'negative',
      engagement_count: 100 + i * 50,
      published_at: new Date(now - i * 2 * 86400000).toISOString(),
      status: 'new',
    })
  }
  seed('social_mentions', mentions)

  // Simulate social_alerts
  seed('social_alerts', [
    { id: 'alert-1', workspace_id: WS_ID, severity: 'low', created_at: new Date().toISOString(), payload: JSON.stringify({ creator_handle: '@creator_alpha' }) },
  ])

  // Simulate watchlist presence
  seed('social_watch_creators', [
    { id: 'wc-1', handle: '@creator_alpha', watchlist_id: 'wl-1', is_active: true },
    { id: 'wc-2', handle: '@creator_alpha', watchlist_id: 'wl-2', is_active: true },
  ])

  // Second creator — fewer signals
  seed('social_mentions', [
    ...dump('social_mentions'),
    { id: 'mention-b1', workspace_id: WS_ID, creator_handle: '@creator_beta', sentiment: 'negative', engagement_count: 10, published_at: new Date().toISOString(), status: 'new' },
  ])
}

// ═══ Tests ═══

describe('Flow G — Creator Profile Lifecycle', () => {
  beforeEach(() => { reset() })

  it('creates a creator profile and retrieves it', async () => {
    const { creator, error } = await createCreatorProfile(WS_ID, {
      canonical_name: 'Alpha Creator',
      primary_platform: 'instagram',
      primary_handle: '@creator_alpha',
      display_name: 'Alpha',
      bio: 'Fitness content creator',
      country: 'BR',
      language: 'pt-BR',
    })

    expect(error).toBeNull()
    expect(creator).toBeTruthy()
    expect(creator!.canonical_name).toBe('Alpha Creator')
    expect(creator!.primary_platform).toBe('instagram')
    expect(creator!.primary_handle).toBe('@creator_alpha')
    expect(creator!.workspace_id).toBe(WS_ID)

    // Verify persisted in DB
    const rows = dump('creator_profiles')
    expect(rows.length).toBe(1)
    expect(rows[0].canonical_name).toBe('Alpha Creator')
  })

  it('syncs a platform profile to an existing creator', async () => {
    const { creator } = await createCreatorProfile(WS_ID, {
      canonical_name: 'Alpha Creator',
      primary_platform: 'instagram',
      primary_handle: '@creator_alpha',
    })

    const { profile, error } = await syncPlatformProfile(creator!.id, {
      platform: 'tiktok',
      handle: '@alpha_tk',
      followers_count: 50000,
      engagement_rate: 4.5,
      avg_views: 12000,
      avg_likes: 800,
      avg_comments: 120,
    })

    expect(error).toBeNull()
    expect(profile).toBeTruthy()
    expect(profile!.platform).toBe('tiktok')
    expect(profile!.followers_count).toBe(50000)

    // Verify in DB
    const ppRows = dump('creator_platform_profiles')
    expect(ppRows.length).toBe(1)
    expect(ppRows[0].handle).toBe('@alpha_tk')
  })

  it('lists creators for a workspace', async () => {
    await createCreatorProfile(WS_ID, { canonical_name: 'Creator A', primary_platform: 'instagram', primary_handle: '@a' })
    await createCreatorProfile(WS_ID, { canonical_name: 'Creator B', primary_platform: 'tiktok', primary_handle: '@b' })

    const { creators, error } = await listCreators(WS_ID)
    expect(error).toBeNull()
    expect(creators.length).toBe(2)
  })
})

describe('Flow H — Health Score Computation from Social Signals', () => {
  beforeEach(() => {
    reset()
    seedSocialSignals()
  })

  it('computes health score from real social mentions/alerts/watchlists', async () => {
    // Create creator first
    seed('creator_profiles', [{
      id: 'creator-alpha-id',
      workspace_id: WS_ID,
      canonical_name: 'Alpha Creator',
      primary_platform: 'instagram',
      primary_handle: '@creator_alpha',
      is_active: true,
    }])

    const { score, error } = await computeHealthScore('creator-alpha-id', WS_ID, '@creator_alpha')

    expect(error).toBeNull()
    expect(score).toBeTruthy()
    expect(score!.score).toBeGreaterThan(0)
    expect(score!.score).toBeLessThanOrEqual(100)
    expect(score!.tier).toBe(tierFromScore(score!.score))

    // Verify signals are populated
    const signals = score!.signals_json as unknown as Record<string, number>
    expect(signals.mention_frequency).toBeGreaterThan(0)     // 12 mentions
    expect(signals.sentiment_trend).toBeGreaterThan(0)       // 7/12 positive
    expect(signals.recent_engagement).toBeGreaterThan(0)     // avg ~375
    expect(signals.watchlist_presence).toBeGreaterThan(0)    // 2 watchlists
    expect(signals.negative_alert_count).toBe(100)           // 0 high/critical alerts
    expect(signals.activity_consistency).toBeGreaterThan(0)  // spread over days

    // Verify persisted in DB
    const healthRows = dump('creator_health_scores')
    expect(healthRows.length).toBe(1)
    expect(healthRows[0].creator_id).toBe('creator-alpha-id')
    expect(healthRows[0].workspace_id).toBe(WS_ID)
  })

  it('getLatestHealth returns persisted score', async () => {
    seed('creator_health_scores', [{
      id: 'hs-1',
      creator_id: 'creator-alpha-id',
      workspace_id: WS_ID,
      score: 72,
      tier: 'good',
      signals_json: { mention_frequency: 60, sentiment_trend: 58, recent_engagement: 50, watchlist_presence: 75, negative_alert_count: 100, activity_consistency: 40 },
      computed_at: new Date().toISOString(),
    }])

    const { score, error } = await getLatestHealth('creator-alpha-id', WS_ID)
    expect(error).toBeNull()
    expect(score).toBeTruthy()
    expect(score!.score).toBe(72)
    expect(score!.tier).toBe('good')
  })
})

describe('Flow I — Brief → Matching with Real Data', () => {
  beforeEach(() => {
    reset()
    seedSocialSignals()

    // Seed two creators with different quality signals
    seed('creator_profiles', [
      {
        id: 'creator-alpha-id',
        workspace_id: WS_ID,
        canonical_name: 'Alpha Creator',
        primary_platform: 'instagram',
        primary_handle: '@creator_alpha',
        is_active: true,
      },
      {
        id: 'creator-beta-id',
        workspace_id: WS_ID,
        canonical_name: 'Beta Creator',
        primary_platform: 'instagram',
        primary_handle: '@creator_beta',
        is_active: true,
      },
    ])

    // Alpha has a media kit with matching categories
    seed('creator_media_kits', [{
      id: 'mk-alpha',
      creator_id: 'creator-alpha-id',
      workspace_id: WS_ID,
      categories: ['fitness', 'saúde', 'beleza'],
    }])

    // Alpha has a good health score
    seed('creator_health_scores', [
      { id: 'hs-alpha', creator_id: 'creator-alpha-id', workspace_id: WS_ID, score: 78, tier: 'good', computed_at: new Date().toISOString() },
      { id: 'hs-beta', creator_id: 'creator-beta-id', workspace_id: WS_ID, score: 25, tier: 'poor', computed_at: new Date().toISOString() },
    ])
  })

  it('creates a brief and computes matches — alpha ranks higher than beta', async () => {
    // Step 1: Create brief
    const { brief, error: bErr } = await createCampaignBrief(WS_ID, {
      name: 'Campanha Fitness Verão 2026',
      objective: 'Brand awareness para nova linha fitness',
      platforms: ['instagram'],
      categories: ['fitness', 'saúde'],
      tone: 'Autêntico',
      budget_range: 'R$5.000 - R$10.000',
    })

    expect(bErr).toBeNull()
    expect(brief).toBeTruthy()
    expect(brief!.name).toBe('Campanha Fitness Verão 2026')

    // Verify brief persisted
    const briefRows = dump('campaign_briefs')
    expect(briefRows.length).toBe(1)

    // Step 2: Compute matches
    const { matches, error: mErr } = await computeMatches(brief!.id, WS_ID)

    expect(mErr).toBeNull()
    expect(matches.length).toBe(2)

    // Step 3: Alpha should rank higher (better health, more mentions, matching categories)
    const alphaMatch = matches.find((m: { creator_id: string }) => m.creator_id === 'creator-alpha-id')
    const betaMatch = matches.find((m: { creator_id: string }) => m.creator_id === 'creator-beta-id')

    expect(alphaMatch).toBeTruthy()
    expect(betaMatch).toBeTruthy()
    expect(alphaMatch!.score).toBeGreaterThan(betaMatch!.score)

    // Step 4: Verify matches persisted in DB
    const matchRows = dump('creator_matches')
    expect(matchRows.length).toBe(2)
    expect(matchRows.find((r: Record<string, unknown>) => r.creator_id === 'creator-alpha-id')).toBeTruthy()

    // Step 5: Verify reasons are explainable
    const reasons = alphaMatch!.reasons_json as Array<{ signal: string; value: number; detail: string }>
    expect(reasons.length).toBe(7) // all 7 signals
    const healthReason = reasons.find((r: { signal: string }) => r.signal === 'health_score')
    expect(healthReason).toBeTruthy()
    expect(healthReason!.detail).toContain('78') // alpha's health score
  })

  it('getMatches returns persisted matches without recomputation', async () => {
    const { brief } = await createCampaignBrief(WS_ID, { name: 'Test Brief' })
    await computeMatches(brief!.id, WS_ID)

    const { matches, error } = await getMatches(brief!.id, WS_ID)
    expect(error).toBeNull()
    expect(matches.length).toBe(2)
  })

  it('recomputation clears old matches and produces fresh ones', async () => {
    const { brief } = await createCampaignBrief(WS_ID, { name: 'Test Brief', platforms: ['instagram'] })

    // First computation
    await computeMatches(brief!.id, WS_ID)
    expect(dump('creator_matches').length).toBe(2)

    // Second computation — should still be 2 (not 4)
    await computeMatches(brief!.id, WS_ID)
    const matchRows = dump('creator_matches')
    // With upsert on brief_id+creator_id, should be exactly 2
    expect(matchRows.filter((r: Record<string, unknown>) => r.brief_id === brief!.id).length).toBe(2)
  })
})

describe('Flow J — Media Kit Auto-Generation', () => {
  beforeEach(() => {
    reset()

    seed('creator_profiles', [{
      id: 'creator-mk-id',
      workspace_id: WS_ID,
      canonical_name: 'MediaKit Creator',
      primary_platform: 'instagram',
      primary_handle: '@mk_creator',
      bio: 'Fitness & lifestyle content',
      is_active: true,
    }])

    seed('creator_platform_profiles', [
      { id: 'pp-ig', creator_id: 'creator-mk-id', platform: 'instagram', handle: '@mk_creator', followers_count: 150000, engagement_rate: 3.8, avg_views: 0, avg_likes: 0, avg_comments: 0 },
      { id: 'pp-tk', creator_id: 'creator-mk-id', platform: 'tiktok', handle: '@mk_tk', followers_count: 80000, engagement_rate: 5.2, avg_views: 0, avg_likes: 0, avg_comments: 0 },
    ])
  })

  it('generates media kit from platform profiles automatically', async () => {
    const { kit, error } = await generateMediaKit('creator-mk-id', WS_ID)

    expect(error).toBeNull()
    expect(kit).toBeTruthy()
    expect(kit!.headline).toContain('MediaKit Creator')
    expect(kit!.headline).toContain('230') // 150K + 80K ≈ 230K
    expect(kit!.short_bio).toBeTruthy()
    expect(kit!.audience_summary).toContain('engajamento')
    expect(kit!.platform_summary_json).toHaveLength(2)

    // Verify persisted
    const mkRows = dump('creator_media_kits')
    expect(mkRows.length).toBe(1)
    expect(mkRows[0].creator_id).toBe('creator-mk-id')
  })

  it('manual saveMediaKit persists and is retrievable', async () => {
    const { kit } = await saveMediaKit('creator-mk-id', WS_ID, {
      headline: 'Custom Headline',
      short_bio: 'Custom bio',
      categories: ['fitness', 'beleza'],
      audience_summary: '230K seguidores',
    })

    expect(kit).toBeTruthy()
    expect(kit!.headline).toBe('Custom Headline')

    const { kit: fetched } = await getMediaKit('creator-mk-id')
    expect(fetched).toBeTruthy()
    expect(fetched!.headline).toBe('Custom Headline')
    expect(fetched!.categories).toContain('fitness')
  })
})

describe('Flow K — Sentiment Enrichment', () => {
  beforeEach(() => {
    reset()
    seedSocialSignals()

    seed('creator_profiles', [{
      id: 'creator-alpha-id',
      workspace_id: WS_ID,
      canonical_name: 'Alpha',
      primary_platform: 'instagram',
      primary_handle: '@creator_alpha',
      is_active: true,
    }])
  })

  it('aggregates sentiment from social mentions', async () => {
    const agg = await aggregateSentiment(WS_ID, 'creator-alpha-id', '@creator_alpha', 30)

    expect(agg.total_mentions).toBe(12)
    expect(agg.positive).toBe(7)
    expect(agg.negative).toBe(2)
    expect(agg.neutral).toBe(3)
    expect(agg.positive_ratio).toBeGreaterThan(0.5)
    expect(agg.net_sentiment).toBeGreaterThan(0) // (7-2)/12 ≈ 0.417
    expect(agg.avg_engagement).toBeGreaterThan(0)
    expect(['improving', 'declining', 'stable', 'insufficient_data']).toContain(agg.trend)
  })
})

describe('Flow L — Brief Lifecycle', () => {
  beforeEach(() => { reset() })

  it('creates, lists, and fetches brief by id', async () => {
    const { brief: b1 } = await createCampaignBrief(WS_ID, { name: 'Brief A', status: 'draft' })
    const { brief: b2 } = await createCampaignBrief(WS_ID, { name: 'Brief B', status: 'active' })

    expect(b1).toBeTruthy()
    expect(b2).toBeTruthy()

    const { briefs } = await listBriefs(WS_ID)
    expect(briefs.length).toBe(2)

    const { brief: fetched } = await getBrief(b1!.id, WS_ID)
    expect(fetched).toBeTruthy()
    expect(fetched!.name).toBe('Brief A')
  })
})
