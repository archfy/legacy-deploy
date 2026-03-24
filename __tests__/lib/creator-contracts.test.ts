// ═══════════════════════════════════════════════════════════════════════
// Creator Contracts — behavioral tests (zero fs)
// Proves: schemas validate correctly, types exist, tier computation works
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import {
  createCreatorSchema,
  updateCreatorSchema,
  createBriefSchema,
  updateBriefSchema,
  upsertMediaKitSchema,
  upsertPlatformProfileSchema,
  computeMatchSchema,
  tierFromScore,
  PLATFORMS,
  LIVE_PLATFORMS,
  FUTURE_PLATFORMS,
  HEALTH_TIERS,
  BRIEF_STATUSES,
} from '@/lib/creators/contracts'
import type {
  CreatorProfile,
  CreatorPlatformProfile,
  CreatorHealthScore,
  HealthSignals,
  CreatorMediaKit,
  PlatformSummary,
  MediaKitLink,
  CampaignBrief,
  CreatorMatch,
  MatchReason,
} from '@/lib/creators/contracts'

const UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
const UUID2 = 'b1ffbc99-9c0b-4ef8-bb6d-6bb9bd380a22'

// ── Domain boundary via exports ──────────────────────────────────────

describe('Contracts — domain constants', () => {
  it('PLATFORMS includes 4 platforms', () => {
    expect(PLATFORMS).toEqual(['instagram', 'tiktok', 'youtube', 'twitter'])
  })

  it('LIVE_PLATFORMS is subset of PLATFORMS', () => {
    for (const p of LIVE_PLATFORMS) expect(PLATFORMS).toContain(p)
  })

  it('FUTURE_PLATFORMS is subset of PLATFORMS', () => {
    for (const p of FUTURE_PLATFORMS) expect(PLATFORMS).toContain(p)
  })

  it('HEALTH_TIERS has 5 tiers', () => {
    expect(HEALTH_TIERS).toEqual(['excellent', 'good', 'average', 'poor', 'unknown'])
  })

  it('BRIEF_STATUSES has 4 statuses', () => {
    expect(BRIEF_STATUSES).toEqual(['draft', 'active', 'completed', 'cancelled'])
  })
})

// ── Type existence (compile-time proof via interface satisfaction) ────

describe('Contracts — type shapes', () => {
  it('CreatorProfile has workspace_id', () => {
    const p: Partial<CreatorProfile> = { workspace_id: 'ws1' }
    expect(p.workspace_id).toBe('ws1')
  })

  it('CreatorPlatformProfile has creator_id', () => {
    const p: Partial<CreatorPlatformProfile> = { creator_id: 'c1', platform: 'instagram' }
    expect(p.creator_id).toBe('c1')
  })

  it('CreatorHealthScore has score and tier', () => {
    const h: Partial<CreatorHealthScore> = { score: 80, tier: 'excellent' }
    expect(h.score).toBe(80)
  })

  it('HealthSignals has 6 required fields', () => {
    const s: HealthSignals = {
      mention_frequency: 50, sentiment_trend: 60, recent_engagement: 70,
      watchlist_presence: 80, negative_alert_count: 90, activity_consistency: 40,
    }
    expect(Object.keys(s)).toHaveLength(6)
  })

  it('CreatorMediaKit has categories array', () => {
    const k: Partial<CreatorMediaKit> = { categories: ['fitness'] }
    expect(k.categories).toEqual(['fitness'])
  })

  it('PlatformSummary has followers and engagement_rate', () => {
    const ps: PlatformSummary = { platform: 'instagram', handle: '@t', followers: 100, engagement_rate: 3.5 }
    expect(ps.followers).toBe(100)
  })

  it('MediaKitLink has label and url', () => {
    const l: MediaKitLink = { label: 'Site', url: 'https://x.com' }
    expect(l.url).toBe('https://x.com')
  })

  it('CampaignBrief has platforms array', () => {
    const b: Partial<CampaignBrief> = { platforms: ['instagram', 'tiktok'] }
    expect(b.platforms).toHaveLength(2)
  })

  it('CreatorMatch has brief_id and creator_id', () => {
    const m: Partial<CreatorMatch> = { brief_id: 'b1', creator_id: 'c1', score: 75 }
    expect(m.score).toBe(75)
  })

  it('MatchReason has signal, weight, value, detail', () => {
    const r: MatchReason = { signal: 'health_score', weight: 0.2, value: 80, detail: 'test' }
    expect(r.weight).toBe(0.2)
  })
})

// ── Zod schemas: createCreatorSchema ─────────────────────────────────

describe('createCreatorSchema', () => {
  it('accepts valid creator', () => {
    expect(createCreatorSchema.safeParse({ workspace_id: UUID, canonical_name: 'Test', primary_platform: 'instagram', primary_handle: 'test' }).success).toBe(true)
  })

  it('rejects missing workspace_id', () => {
    expect(createCreatorSchema.safeParse({ canonical_name: 'Test', primary_handle: 'test' }).success).toBe(false)
  })

  it('rejects empty canonical_name', () => {
    expect(createCreatorSchema.safeParse({ workspace_id: UUID, canonical_name: '', primary_handle: 'test' }).success).toBe(false)
  })

  it('defaults platform to instagram', () => {
    const r = createCreatorSchema.safeParse({ workspace_id: UUID, canonical_name: 'Test', primary_handle: 'test' })
    expect(r.success && r.data.primary_platform).toBe('instagram')
  })

  it('accepts all PLATFORMS', () => {
    for (const p of PLATFORMS) {
      expect(createCreatorSchema.safeParse({ workspace_id: UUID, canonical_name: 'T', primary_platform: p, primary_handle: 't' }).success).toBe(true)
    }
  })
})

// ── Zod: updateCreatorSchema ─────────────────────────────────────────

describe('updateCreatorSchema', () => {
  it('accepts partial', () => { expect(updateCreatorSchema.safeParse({ display_name: 'X' }).success).toBe(true) })
  it('accepts is_active', () => { expect(updateCreatorSchema.safeParse({ is_active: false }).success).toBe(true) })
  it('accepts empty', () => { expect(updateCreatorSchema.safeParse({}).success).toBe(true) })
})

// ── Zod: createBriefSchema ───────────────────────────────────────────

describe('createBriefSchema', () => {
  it('accepts valid brief', () => {
    expect(createBriefSchema.safeParse({ workspace_id: UUID, name: 'Test', platforms: ['instagram'] }).success).toBe(true)
  })

  it('rejects missing name', () => {
    expect(createBriefSchema.safeParse({ workspace_id: UUID }).success).toBe(false)
  })

  it('accepts all BRIEF_STATUSES', () => {
    for (const s of BRIEF_STATUSES) {
      expect(createBriefSchema.safeParse({ workspace_id: UUID, name: 'T', status: s }).success).toBe(true)
    }
  })

  it('rejects invalid status', () => {
    expect(createBriefSchema.safeParse({ workspace_id: UUID, name: 'T', status: 'nope' }).success).toBe(false)
  })
})

// ── Zod: other schemas ───────────────────────────────────────────────

describe('other schemas', () => {
  it('updateBriefSchema accepts partial', () => { expect(updateBriefSchema.safeParse({ name: 'X' }).success).toBe(true) })
  it('upsertMediaKitSchema accepts empty', () => { expect(upsertMediaKitSchema.safeParse({}).success).toBe(true) })
  it('upsertMediaKitSchema accepts full', () => {
    expect(upsertMediaKitSchema.safeParse({
      headline: 'H', categories: ['a'], platform_summary_json: [{ platform: 'ig', handle: '@x', followers: 1, engagement_rate: 1 }],
      links_json: [{ label: 'L', url: 'https://x.com' }],
    }).success).toBe(true)
  })
  it('upsertPlatformProfileSchema accepts valid', () => {
    expect(upsertPlatformProfileSchema.safeParse({ platform: 'tiktok', handle: '@t' }).success).toBe(true)
  })
  it('upsertPlatformProfileSchema rejects invalid platform', () => {
    expect(upsertPlatformProfileSchema.safeParse({ platform: 'snapchat', handle: '@t' }).success).toBe(false)
  })
  it('computeMatchSchema accepts UUIDs', () => {
    expect(computeMatchSchema.safeParse({ workspace_id: UUID, brief_id: UUID2 }).success).toBe(true)
  })
  it('computeMatchSchema rejects non-UUIDs', () => {
    expect(computeMatchSchema.safeParse({ workspace_id: 'x', brief_id: 'y' }).success).toBe(false)
  })
})

// ── tierFromScore ────────────────────────────────────────────────────

describe('tierFromScore', () => {
  it.each([
    [0, 'unknown'], [1, 'poor'], [39, 'poor'], [40, 'average'],
    [59, 'average'], [60, 'good'], [79, 'good'], [80, 'excellent'], [100, 'excellent'],
  ] as const)('score %d → %s', (s, t) => { expect(tierFromScore(s)).toBe(t) })
})
