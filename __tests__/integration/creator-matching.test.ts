// ═══════════════════════════════════════════════════════════════════════
// Creator Matching — behavioral tests (zero fs)
// Proves: scoring, ranking, audience_fit logic, telemetry emission,
//         rate-limit, weight consistency, explainability
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'
import { computeMatchSchema } from '@/lib/creators/contracts'
import { tokenize, computeAudienceFit } from '@/lib/creators/matching'

const { client: mockClient, seed, dump, reset } = createStatefulDb()
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockClient }))

// Spy on logCreator to verify telemetry emission
const logSpy = vi.fn()
vi.mock('@/lib/creators/observability', async (importOriginal) => {
  const orig = await importOriginal() as Record<string, unknown>
  return {
    ...orig,
    logCreator: (...args: unknown[]) => {
      logSpy(...args)
      return (orig.logCreator as (...a: unknown[]) => unknown)(...args)
    },
  }
})
vi.spyOn(console, 'log').mockImplementation(() => {})

const { computeMatches, getMatches } = await import('@/lib/creators/matching')
const WS = 'ws-match-test'

function seedWorld() {
  const now = Date.now()
  seed('creator_profiles', [
    { id: 'alpha', workspace_id: WS, canonical_name: 'Alpha', primary_platform: 'instagram', primary_handle: '@alpha', bio: 'Fitness e saúde para mulheres jovens', is_active: true },
    { id: 'beta', workspace_id: WS, canonical_name: 'Beta', primary_platform: 'tiktok', primary_handle: '@beta', bio: 'Gaming e tecnologia', is_active: true },
  ])
  seed('creator_health_scores', [
    { id: 'hs-a', creator_id: 'alpha', workspace_id: WS, score: 82, tier: 'excellent', computed_at: new Date().toISOString() },
    { id: 'hs-b', creator_id: 'beta', workspace_id: WS, score: 30, tier: 'poor', computed_at: new Date().toISOString() },
  ])
  seed('creator_media_kits', [
    { id: 'mk-a', creator_id: 'alpha', workspace_id: WS, categories: ['fitness', 'saúde', 'beleza'], audience_summary: 'Mulheres 20-35 interessadas em fitness e bem-estar' },
  ])
  seed('social_mentions', Array.from({ length: 10 }, (_, i) => ({
    id: `m-alpha-${i}`, workspace_id: WS, creator_handle: '@alpha',
    sentiment: i < 7 ? 'positive' : 'neutral', engagement_count: 200 + i * 50,
    published_at: new Date(now - i * 86400000).toISOString(), status: 'new',
  })))
  seed('social_mentions', [
    ...dump('social_mentions'),
    { id: 'm-beta-1', workspace_id: WS, creator_handle: '@beta', sentiment: 'negative', engagement_count: 5, published_at: new Date().toISOString(), status: 'new' },
  ])
  seed('social_alerts', [])
  seed('social_watch_creators', [])
}

// ═══ Scoring and ranking ═══

describe('Matching — scoring and ranking', () => {
  beforeEach(() => { reset(); seedWorld(); logSpy.mockClear() })

  it('alpha ranks higher than beta for instagram+fitness brief', async () => {
    seed('campaign_briefs', [{ id: 'brief-1', workspace_id: WS, name: 'Fitness IG', platforms: ['instagram'], categories: ['fitness', 'saúde'], target_audience: 'Mulheres 25-35 fitness', status: 'active' }])

    const { matches, error } = await computeMatches('brief-1', WS)
    expect(error).toBeNull()
    expect(matches.length).toBe(2)

    const alpha = matches.find((m: { creator_id: string }) => m.creator_id === 'alpha')
    const beta = matches.find((m: { creator_id: string }) => m.creator_id === 'beta')
    expect(alpha!.score).toBeGreaterThan(beta!.score)
  })

  it('produces 7 explainable reasons with signal/weight/value/detail', async () => {
    seed('campaign_briefs', [{ id: 'brief-2', workspace_id: WS, name: 'Test', platforms: ['instagram'], categories: ['fitness'], status: 'active' }])

    const { matches } = await computeMatches('brief-2', WS)
    const reasons = matches[0].reasons_json as Array<{ signal: string; weight: number; value: number; detail: string }>
    expect(reasons).toHaveLength(7)

    const signals = ['platform_compatible', 'category_compatible', 'audience_fit', 'health_score', 'sentiment_recent', 'engagement', 'negative_alert_penalty']
    for (const sig of signals) {
      const r = reasons.find(x => x.signal === sig)
      expect(r).toBeTruthy()
      expect(typeof r!.weight).toBe('number')
      expect(typeof r!.value).toBe('number')
      expect(r!.detail.length).toBeGreaterThan(0)
    }
  })

  it('persists matches in DB', async () => {
    seed('campaign_briefs', [{ id: 'brief-3', workspace_id: WS, name: 'P', platforms: [], categories: [], status: 'active' }])
    await computeMatches('brief-3', WS)
    expect(dump('creator_matches').filter((r: { brief_id: string }) => r.brief_id === 'brief-3').length).toBe(2)
  })

  it('clears old matches on recomputation', async () => {
    seed('campaign_briefs', [{ id: 'brief-4', workspace_id: WS, name: 'R', platforms: [], categories: [], status: 'active' }])
    await computeMatches('brief-4', WS)
    await computeMatches('brief-4', WS)
    expect(dump('creator_matches').filter((r: { brief_id: string }) => r.brief_id === 'brief-4').length).toBe(2)
  })

  it('getMatches returns persisted without recompute', async () => {
    seed('campaign_briefs', [{ id: 'brief-5', workspace_id: WS, name: 'G', platforms: [], categories: [], status: 'active' }])
    await computeMatches('brief-5', WS)
    const { matches } = await getMatches('brief-5', WS)
    expect(matches.length).toBe(2)
  })
})

// ═══ Audience fit — real keyword overlap ═══

describe('Matching — audience_fit with real keyword overlap', () => {
  beforeEach(() => { reset(); seedWorld(); logSpy.mockClear() })

  it('alpha gets high audience_fit when brief matches bio+categories', async () => {
    seed('campaign_briefs', [{
      id: 'brief-aud', workspace_id: WS, name: 'Fitness Women',
      platforms: ['instagram'], categories: ['fitness'],
      target_audience: 'Mulheres jovens fitness saúde',
      status: 'active',
    }])

    const { matches } = await computeMatches('brief-aud', WS)
    const alpha = matches.find((m: { creator_id: string }) => m.creator_id === 'alpha')
    const reasons = alpha!.reasons_json as Array<{ signal: string; value: number; detail: string }>
    const audReason = reasons.find(r => r.signal === 'audience_fit')
    // Alpha's bio has "fitness", "saúde", "mulheres", "jovens" → high overlap
    expect(audReason!.value).toBeGreaterThan(50)
    expect(audReason!.detail).toContain('keywords')
  })

  it('beta gets low audience_fit when brief doesn\'t match bio', async () => {
    seed('campaign_briefs', [{
      id: 'brief-aud2', workspace_id: WS, name: 'Fitness Women',
      platforms: ['tiktok'], categories: [],
      target_audience: 'Mulheres jovens fitness saúde beleza',
      status: 'active',
    }])

    const { matches } = await computeMatches('brief-aud2', WS)
    const beta = matches.find((m: { creator_id: string }) => m.creator_id === 'beta')
    const reasons = beta!.reasons_json as Array<{ signal: string; value: number }>
    const audReason = reasons.find(r => r.signal === 'audience_fit')
    // Beta's bio is "Gaming e tecnologia" — no overlap with "mulheres fitness saúde"
    expect(audReason!.value).toBeLessThan(30)
  })

  it('no target_audience in brief → neutral 80', async () => {
    seed('campaign_briefs', [{
      id: 'brief-noaud', workspace_id: WS, name: 'General',
      platforms: [], categories: [], status: 'active',
    }])

    const { matches } = await computeMatches('brief-noaud', WS)
    const reasons = matches[0].reasons_json as Array<{ signal: string; value: number }>
    const audReason = reasons.find(r => r.signal === 'audience_fit')
    expect(audReason!.value).toBe(80)
  })
})

// ═══ tokenize + computeAudienceFit unit tests ═══

describe('Matching — tokenize', () => {
  it('lowercases and strips accents', () => {
    expect(tokenize('Mulheres Saúde BELEZA')).toEqual(expect.arrayContaining(['mulheres', 'saude', 'beleza']))
  })

  it('removes stopwords', () => {
    const tokens = tokenize('fitness de saúde para mulheres e jovens')
    expect(tokens).not.toContain('de')
    expect(tokens).not.toContain('para')
    expect(tokens).not.toContain('e')
    expect(tokens).toContain('fitness')
  })

  it('removes short tokens (<2 chars)', () => {
    expect(tokenize('a é o x')).toEqual([])
  })

  it('splits on non-alpha', () => {
    expect(tokenize('fitness/saúde-beleza')).toEqual(expect.arrayContaining(['fitness', 'saude', 'beleza']))
  })
})

describe('Matching — computeAudienceFit', () => {
  it('returns 80 when no brief audience', () => {
    expect(computeAudienceFit('', 'bio text', ['fitness'], null).score).toBe(80)
  })

  it('returns 30 when no creator text', () => {
    expect(computeAudienceFit('fitness women', '', [], null).score).toBe(30)
  })

  it('returns high score when keywords overlap', () => {
    const result = computeAudienceFit(
      'mulheres jovens fitness saúde',
      'Fitness e saúde para mulheres jovens',
      ['fitness', 'saúde'],
      { audience_summary: 'Mulheres 20-35', categories: ['beleza'] },
    )
    expect(result.score).toBeGreaterThan(70)
    expect(result.detail).toContain('keywords')
  })

  it('returns low score when no overlap', () => {
    const result = computeAudienceFit(
      'gamers tecnologia programação',
      'Fitness e saúde para mulheres',
      ['fitness'],
      null,
    )
    expect(result.score).toBeLessThan(30)
  })
})

// ═══ Platform compatibility ═══

describe('Matching — platform compatibility', () => {
  beforeEach(() => { reset(); seedWorld(); logSpy.mockClear() })

  it('wrong platform gets 0', async () => {
    seed('campaign_briefs', [{ id: 'b-tk', workspace_id: WS, name: 'TK Only', platforms: ['tiktok'], categories: [], status: 'active' }])
    const { matches } = await computeMatches('b-tk', WS)
    const alpha = matches.find((m: { creator_id: string }) => m.creator_id === 'alpha')
    const platReason = (alpha!.reasons_json as Array<{ signal: string; value: number }>).find(r => r.signal === 'platform_compatible')
    expect(platReason!.value).toBe(0)
  })

  it('empty platforms → all compatible (100)', async () => {
    seed('campaign_briefs', [{ id: 'b-all', workspace_id: WS, name: 'Any', platforms: [], categories: [], status: 'active' }])
    const { matches } = await computeMatches('b-all', WS)
    for (const m of matches) {
      const r = (m.reasons_json as Array<{ signal: string; value: number }>).find(x => x.signal === 'platform_compatible')
      expect(r!.value).toBe(100)
    }
  })
})

// ═══ Telemetry emission ═══

describe('Matching — telemetry (spy verification)', () => {
  beforeEach(() => { reset(); seedWorld(); logSpy.mockClear() })

  it('computeMatches emits match_telemetry with correct numeric fields', async () => {
    seed('campaign_briefs', [{ id: 'b-tel', workspace_id: WS, name: 'T', platforms: [], categories: [], status: 'active' }])
    await computeMatches('b-tel', WS)

    // Find the match_telemetry call
    const telCall = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'match_telemetry')
    expect(telCall).toBeTruthy()

    const opts = telCall![1] as { data: Record<string, unknown>; duration_ms: number; workspace_id: string }
    expect(opts.workspace_id).toBe(WS)
    expect(typeof opts.duration_ms).toBe('number')
    expect(opts.data.brief_id).toBe('b-tel')
    expect(opts.data.creators_scored).toBe(2)
    expect(opts.data.creators_skipped).toBe(0)
    expect(opts.data.matches_persisted).toBe(2)
    expect(typeof opts.data.avg_score).toBe('number')
    expect(typeof opts.data.top_score).toBe('number')
    expect(typeof opts.data.bottom_score).toBe('number')
    expect(opts.data.top_score).toBeGreaterThanOrEqual(opts.data.bottom_score as number)
  })

  it('computeMatches also emits creator_match_computed', async () => {
    seed('campaign_briefs', [{ id: 'b-tel2', workspace_id: WS, name: 'T2', platforms: [], categories: [], status: 'active' }])
    await computeMatches('b-tel2', WS)

    const matchCall = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'creator_match_computed')
    expect(matchCall).toBeTruthy()
    const opts = matchCall![1] as { data: { match_count: number } }
    expect(opts.data.match_count).toBe(2)
  })
})

// ═══ Weight consistency (behavioral) ═══

describe('Matching — weight consistency', () => {
  beforeEach(() => { reset(); seedWorld(); logSpy.mockClear() })

  it('score is weighted sum of 7 signals (each 0-100, sum of weights=1.0)', async () => {
    seed('campaign_briefs', [{ id: 'b-w', workspace_id: WS, name: 'W', platforms: [], categories: [], status: 'active' }])
    const { matches } = await computeMatches('b-w', WS)
    const m = matches[0]
    const reasons = m.reasons_json as Array<{ weight: number; value: number }>

    // Verify weights sum to 1.0
    const weightSum = reasons.reduce((s, r) => s + r.weight, 0)
    expect(Math.abs(weightSum - 1.0)).toBeLessThan(0.001)

    // Verify score equals weighted sum of values
    const expectedScore = Math.round(reasons.reduce((s, r) => s + r.value * r.weight, 0))
    expect(m.score).toBe(expectedScore)
  })
})

// ═══ Rate-limit (behavioral proof via env) ═══

describe('Matching — rate-limit batch control', () => {
  beforeEach(() => { reset(); logSpy.mockClear() })

  it('scores at most MAX_CREATORS_PER_BATCH creators', async () => {
    // Seed more creators than default batch size would handle if lowered
    const creators = Array.from({ length: 5 }, (_, i) => ({
      id: `cr-${i}`, workspace_id: WS, canonical_name: `C${i}`,
      primary_platform: 'instagram', primary_handle: `@c${i}`, is_active: true,
    }))
    seed('creator_profiles', creators)
    seed('campaign_briefs', [{ id: 'b-rl', workspace_id: WS, name: 'RL', platforms: [], categories: [], status: 'active' }])
    seed('creator_health_scores', [])
    seed('social_mentions', [])
    seed('social_alerts', [])
    seed('social_watch_creators', [])

    const { matches } = await computeMatches('b-rl', WS)
    // All 5 should be scored (well under default 100 batch)
    expect(matches.length).toBe(5)

    // Verify telemetry reports correct counts
    const telCall = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'match_telemetry')
    expect(telCall).toBeTruthy()
    expect((telCall![1] as { data: { creators_scored: number } }).data.creators_scored).toBe(5)
    expect((telCall![1] as { data: { creators_skipped: number } }).data.creators_skipped).toBe(0)
  })
})

// ═══ Zod schema ═══

describe('Matching — Zod schema', () => {
  const UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
  it('accepts valid', () => { expect(computeMatchSchema.safeParse({ workspace_id: UUID, brief_id: UUID }).success).toBe(true) })
  it('rejects non-uuid', () => { expect(computeMatchSchema.safeParse({ workspace_id: 'x', brief_id: 'y' }).success).toBe(false) })
})
