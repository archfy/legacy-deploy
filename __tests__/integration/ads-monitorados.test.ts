import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const { client: mockClient, seed, dump, reset } = createStatefulDb()
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockClient }))
vi.spyOn(console, 'log').mockImplementation(() => {})

const { listAdFlags, getAdFlag, linkAdUsage, getEnrichedAdDetail } = await import('@/lib/ads-usage/flags')
const WS = 'ws-ads-test'

describe('Ads Monitorados — listing', () => {
  beforeEach(() => { reset() })

  it('lists all ad flags for workspace', async () => {
    seed('ad_usage_flags', [
      { id: 'af-1', workspace_id: WS, entity_type: 'creator', entity_id: 'c-1', ad_platform: 'meta', campaign_name: 'Summer', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
      { id: 'af-2', workspace_id: WS, entity_type: 'post', entity_id: 'p-1', ad_platform: 'google', campaign_name: 'Winter', status: 'ended', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
    ])

    const { flags, error } = await listAdFlags(WS)
    expect(error).toBeNull()
    expect(flags.length).toBe(2)
  })

  it('filters by entity_type', async () => {
    seed('ad_usage_flags', [
      { id: 'af-1', workspace_id: WS, entity_type: 'creator', entity_id: 'c-1', ad_platform: 'meta', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
      { id: 'af-2', workspace_id: WS, entity_type: 'post', entity_id: 'p-1', ad_platform: 'google', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
    ])

    const { flags } = await listAdFlags(WS, 'post')
    expect(flags.length).toBe(1)
    expect(flags[0].entity_type).toBe('post')
  })

  it('returns empty for workspace with no flags', async () => {
    const { flags } = await listAdFlags(WS)
    expect(flags).toEqual([])
  })
})

describe('Ads Monitorados — detail', () => {
  beforeEach(() => { reset() })

  it('gets ad flag by id', async () => {
    seed('ad_usage_flags', [{
      id: 'af-detail', workspace_id: WS, entity_type: 'mention', entity_id: 'm-1',
      ad_platform: 'tiktok', campaign_name: 'TikTok Push', adset_name: 'Adset A',
      ad_name: 'Reel Fit', status: 'active', external_ad_id: 'ext-123',
      created_at: new Date().toISOString(), observed_at: new Date().toISOString(),
    }])

    const { flag, error } = await getAdFlag('af-detail', WS)
    expect(error).toBeNull()
    expect(flag!.ad_platform).toBe('tiktok')
    expect(flag!.campaign_name).toBe('TikTok Push')
    expect(flag!.ad_name).toBe('Reel Fit')
  })
})

describe('Ads Monitorados — create via linkAdUsage', () => {
  beforeEach(() => { reset() })

  it('creates ad flag with all fields', async () => {
    const { flag } = await linkAdUsage(WS, {
      entity_type: 'creator', entity_id: 'c-1', ad_platform: 'meta',
      external_ad_id: 'fb-456', campaign_name: 'Brand Awareness',
      adset_name: 'Women 25-35', ad_name: 'Carousel #2', status: 'active',
      metadata_json: { spend: 500 },
    })

    expect(flag!.external_ad_id).toBe('fb-456')
    expect(flag!.adset_name).toBe('Women 25-35')

    const rows = dump('ad_usage_flags')
    expect(rows.length).toBe(1)
  })
})

describe('Ads Monitorados — enriched detail', () => {
  beforeEach(() => {
    reset()
    // Creator + health for entity context resolution
    seed('creator_profiles', [{ id: 'c-1', workspace_id: WS, canonical_name: 'Alpha', display_name: 'Alpha Creator', primary_platform: 'instagram', primary_handle: '@alpha', is_active: true }])
    seed('creator_health_scores', [{ id: 'hs-1', creator_id: 'c-1', workspace_id: WS, score: 82, tier: 'excellent', computed_at: new Date().toISOString() }])
    // Two ads for same creator
    seed('ad_usage_flags', [
      { id: 'af-1', workspace_id: WS, entity_type: 'creator', entity_id: 'c-1', ad_platform: 'meta', campaign_name: 'Summer', ad_name: 'Reel A', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
      { id: 'af-2', workspace_id: WS, entity_type: 'creator', entity_id: 'c-1', ad_platform: 'meta', campaign_name: 'Summer', ad_name: 'Story B', status: 'paused', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
    ])
  })

  it('resolves entity context with creator name + health', async () => {
    const { detail } = await getEnrichedAdDetail('af-1', WS)
    expect(detail).toBeTruthy()
    expect(detail!.entity_context.entity_label).toContain('Alpha')
    expect(detail!.entity_context.entity_label).toContain('@alpha')
    expect(detail!.entity_context.health_score).toBe(82)
    expect(detail!.entity_context.health_tier).toBe('excellent')
  })

  it('includes sibling ads for same entity', async () => {
    const { detail } = await getEnrichedAdDetail('af-1', WS)
    expect(detail!.sibling_ads.length).toBe(1)
    expect(detail!.sibling_ads[0].id).toBe('af-2')
  })

  it('computes campaign summary', async () => {
    const { detail } = await getEnrichedAdDetail('af-1', WS)
    expect(detail!.campaign_summary.total_ads).toBe(2)
    expect(detail!.campaign_summary.active_ads).toBe(1)
    expect(detail!.campaign_summary.platforms).toContain('meta')
  })

  it('returns not_found for invalid id', async () => {
    const { detail, error } = await getEnrichedAdDetail('nonexistent', WS)
    expect(detail).toBeNull()
    expect(error).toBeTruthy()
  })
})
