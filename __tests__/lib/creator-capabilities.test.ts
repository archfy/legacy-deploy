// ═══════════════════════════════════════════════════════════════════════
// Creator Capabilities — matrix + platform maturity tests
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import {
  CREATOR_CAPABILITY_MATRIX, CREATOR_SUBDOMAINS,
  LIVE_PLATFORMS, FUTURE_PLATFORMS, ALL_PLATFORMS,
  hasCreatorCapability, getPlatformMaturity, isLivePlatform,
  getPlatformsWithCapability,
} from '@/lib/creators/capabilities'
import { LIVE_PLATFORMS as CONTRACT_LIVE, FUTURE_PLATFORMS as CONTRACT_FUTURE } from '@/lib/creators/contracts'

describe('Capabilities — matrix structure', () => {
  it('has 4 platforms', () => {
    expect(ALL_PLATFORMS.length).toBe(4)
    expect(ALL_PLATFORMS).toContain('instagram')
    expect(ALL_PLATFORMS).toContain('tiktok')
    expect(ALL_PLATFORMS).toContain('youtube')
    expect(ALL_PLATFORMS).toContain('twitter')
  })

  it('has 8 subdomains', () => {
    expect(CREATOR_SUBDOMAINS.length).toBe(8)
  })

  it('matrix covers all 4×8=32 cells', () => {
    for (const platform of ALL_PLATFORMS) {
      for (const sub of CREATOR_SUBDOMAINS) {
        const cap = CREATOR_CAPABILITY_MATRIX[platform]?.capabilities[sub]
        expect(typeof cap).toBe('boolean')
      }
    }
  })

  it('every platform has a maturity level', () => {
    for (const platform of ALL_PLATFORMS) {
      expect(['live', 'future_contract', 'stub']).toContain(CREATOR_CAPABILITY_MATRIX[platform].maturity)
    }
  })

  it('every platform has notes', () => {
    for (const platform of ALL_PLATFORMS) {
      expect(CREATOR_CAPABILITY_MATRIX[platform].notes.length).toBeGreaterThan(10)
    }
  })
})

describe('Capabilities — live vs future', () => {
  it('instagram and tiktok are live', () => {
    expect(LIVE_PLATFORMS).toEqual(['instagram', 'tiktok'])
    expect(isLivePlatform('instagram')).toBe(true)
    expect(isLivePlatform('tiktok')).toBe(true)
  })

  it('youtube and twitter are future contracts', () => {
    expect(FUTURE_PLATFORMS).toEqual(['youtube', 'twitter'])
    expect(getPlatformMaturity('youtube')).toBe('future_contract')
    expect(getPlatformMaturity('twitter')).toBe('future_contract')
  })

  it('live platforms match contracts.ts LIVE_PLATFORMS', () => {
    expect(CONTRACT_LIVE).toEqual(LIVE_PLATFORMS)
  })

  it('future platforms match contracts.ts FUTURE_PLATFORMS', () => {
    expect(CONTRACT_FUTURE).toEqual(FUTURE_PLATFORMS)
  })
})

describe('Capabilities — live platforms have full Social Listening bridge', () => {
  it.each(LIVE_PLATFORMS)('%s has health_score capability', (p) => {
    expect(hasCreatorCapability(p, 'health_score')).toBe(true)
  })

  it.each(LIVE_PLATFORMS)('%s has sentiment_enrichment', (p) => {
    expect(hasCreatorCapability(p, 'sentiment_enrichment')).toBe(true)
  })

  it.each(LIVE_PLATFORMS)('%s has mention_tracking', (p) => {
    expect(hasCreatorCapability(p, 'mention_tracking')).toBe(true)
  })

  it.each(LIVE_PLATFORMS)('%s has alert_tracking', (p) => {
    expect(hasCreatorCapability(p, 'alert_tracking')).toBe(true)
  })
})

describe('Capabilities — future platforms lack Social Listening bridge', () => {
  it.each(FUTURE_PLATFORMS)('%s does NOT have health_score', (p) => {
    expect(hasCreatorCapability(p, 'health_score')).toBe(false)
  })

  it.each(FUTURE_PLATFORMS)('%s does NOT have sentiment_enrichment', (p) => {
    expect(hasCreatorCapability(p, 'sentiment_enrichment')).toBe(false)
  })

  it.each(FUTURE_PLATFORMS)('%s does NOT have mention_tracking', (p) => {
    expect(hasCreatorCapability(p, 'mention_tracking')).toBe(false)
  })

  it.each(FUTURE_PLATFORMS)('%s DOES have profile_sync (manual entry)', (p) => {
    expect(hasCreatorCapability(p, 'profile_sync')).toBe(true)
  })

  it.each(FUTURE_PLATFORMS)('%s DOES have media_kit (manual data)', (p) => {
    expect(hasCreatorCapability(p, 'media_kit')).toBe(true)
  })

  it.each(FUTURE_PLATFORMS)('%s DOES have campaign_matching (baseline)', (p) => {
    expect(hasCreatorCapability(p, 'campaign_matching')).toBe(true)
  })
})

describe('Capabilities — query helpers', () => {
  it('getPlatformsWithCapability for health_score returns only live', () => {
    const platforms = getPlatformsWithCapability('health_score')
    expect(platforms).toEqual(expect.arrayContaining(['instagram', 'tiktok']))
    expect(platforms).not.toContain('youtube')
    expect(platforms).not.toContain('twitter')
  })

  it('getPlatformsWithCapability for profile_sync returns all 4', () => {
    const platforms = getPlatformsWithCapability('profile_sync')
    expect(platforms.length).toBe(4)
  })

  it('unknown platform returns stub maturity', () => {
    expect(getPlatformMaturity('snapchat')).toBe('stub')
  })

  it('unknown platform has no capabilities', () => {
    expect(hasCreatorCapability('snapchat', 'health_score')).toBe(false)
  })
})
