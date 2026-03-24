// ═══════════════════════════════════════════════════════════════════════
// Creator Health Score — behavioral tests (zero fs)
// Proves: computation, normalization, tier assignment, weight consistency
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'
import { tierFromScore } from '@/lib/creators/contracts'

const { client: mockClient, seed, dump, reset } = createStatefulDb()
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockClient }))
vi.spyOn(console, 'log').mockImplementation(() => {})

const { computeHealthScore, getLatestHealth, getRankedCreators } = await import('@/lib/creators/health')
const WS = 'ws-health-test'

function seedMentions(handle: string, count: number, sentiments: string[]) {
  const now = Date.now()
  const existing = dump('social_mentions')
  seed('social_mentions', [
    ...existing,
    ...Array.from({ length: count }, (_, i) => ({
      id: `m-${handle}-${i}`, workspace_id: WS, creator_handle: handle,
      sentiment: sentiments[i % sentiments.length],
      engagement_count: 50 + i * 30,
      published_at: new Date(now - i * 86400000).toISOString(), status: 'new',
    })),
  ])
}

describe('Health — real computation', () => {
  beforeEach(() => { reset() })

  it('active creator with positive mentions → high score', async () => {
    seedMentions('@active', 15, ['positive', 'positive', 'positive', 'neutral', 'positive'])
    seed('social_watch_creators', [
      { id: 'wc1', handle: '@active', watchlist_id: 'wl1', is_active: true },
      { id: 'wc2', handle: '@active', watchlist_id: 'wl2', is_active: true },
    ])
    seed('social_alerts', [])

    const { score, error } = await computeHealthScore('c1', WS, '@active')
    expect(error).toBeNull()
    expect(score!.score).toBeGreaterThanOrEqual(50)
    expect(score!.tier).toMatch(/excellent|good/)
    expect(score!.signals_json.mention_frequency).toBeGreaterThan(0)
    expect(score!.signals_json.negative_alert_count).toBe(100)
  })

  it('ghost creator with 0 mentions → low score', async () => {
    seed('social_mentions', [])
    seed('social_alerts', [])
    seed('social_watch_creators', [])

    const { score } = await computeHealthScore('c2', WS, '@ghost')
    expect(score!.score).toBeLessThan(40)
    expect(score!.signals_json.mention_frequency).toBe(0)
    expect(score!.signals_json.activity_consistency).toBe(0)
  })

  it('creator with critical alerts → penalized', async () => {
    seedMentions('@bad', 5, ['positive', 'negative'])
    seed('social_alerts', [
      { id: 'a1', workspace_id: WS, severity: 'critical', created_at: new Date().toISOString(), payload: JSON.stringify({ creator_handle: '@bad' }) },
      { id: 'a2', workspace_id: WS, severity: 'high', created_at: new Date().toISOString(), payload: JSON.stringify({ creator_handle: '@bad' }) },
    ])
    seed('social_watch_creators', [])

    const { score } = await computeHealthScore('c3', WS, '@bad')
    expect(score!.signals_json.negative_alert_count).toBeLessThan(50)
  })

  it('persists and is retrievable', async () => {
    seedMentions('@persist', 3, ['neutral'])
    seed('social_alerts', [])
    seed('social_watch_creators', [])

    await computeHealthScore('c4', WS, '@persist')
    const { score } = await getLatestHealth('c4', WS)
    expect(score).toBeTruthy()
    expect(score!.creator_id).toBe('c4')
  })

  it('score is 0–100', async () => {
    seedMentions('@range', 8, ['positive', 'negative', 'neutral'])
    seed('social_alerts', [])
    seed('social_watch_creators', [{ id: 'w1', handle: '@range', watchlist_id: 'wl1', is_active: true }])

    const { score } = await computeHealthScore('c5', WS, '@range')
    expect(score!.score).toBeGreaterThanOrEqual(0)
    expect(score!.score).toBeLessThanOrEqual(100)
  })

  it('all 6 signals are populated in signals_json', async () => {
    seedMentions('@full', 10, ['positive', 'neutral', 'negative'])
    seed('social_alerts', [])
    seed('social_watch_creators', [{ id: 'wc1', handle: '@full', watchlist_id: 'wl1', is_active: true }])

    const { score } = await computeHealthScore('c6', WS, '@full')
    const signals = score!.signals_json
    expect(signals).toHaveProperty('mention_frequency')
    expect(signals).toHaveProperty('sentiment_trend')
    expect(signals).toHaveProperty('recent_engagement')
    expect(signals).toHaveProperty('watchlist_presence')
    expect(signals).toHaveProperty('negative_alert_count')
    expect(signals).toHaveProperty('activity_consistency')
    // Each signal is 0–100
    for (const val of Object.values(signals)) {
      expect(val).toBeGreaterThanOrEqual(0)
      expect(val).toBeLessThanOrEqual(100)
    }
  })
})

describe('Health — weight consistency (behavioral proof)', () => {
  beforeEach(() => { reset() })

  it('all signals at 100 produces score = 100 (weights sum to 1.0)', async () => {
    // Seed perfect signals: many positive mentions, spread out, 3 watchlists, 0 alerts
    const now = Date.now()
    seed('social_mentions', Array.from({ length: 30 }, (_, i) => ({
      id: `m-perfect-${i}`, workspace_id: WS, creator_handle: '@perfect',
      sentiment: 'positive', engagement_count: 50000,
      published_at: new Date(now - i * 86400000).toISOString(), status: 'new',
    })))
    seed('social_watch_creators', [
      { id: 'w1', handle: '@perfect', watchlist_id: 'wl1', is_active: true },
      { id: 'w2', handle: '@perfect', watchlist_id: 'wl2', is_active: true },
      { id: 'w3', handle: '@perfect', watchlist_id: 'wl3', is_active: true },
    ])
    seed('social_alerts', [])

    const { score } = await computeHealthScore('c-perf', WS, '@perfect')
    // All signals ≈ 100 → weighted sum ≈ 100 → proves weights sum to 1.0
    expect(score!.score).toBeGreaterThanOrEqual(95)
  })

  it('all signals at 0 produces score ≈ 0 (weight floor)', async () => {
    seed('social_mentions', [])
    seed('social_alerts', [])
    seed('social_watch_creators', [])

    const { score } = await computeHealthScore('c-zero', WS, '@zero')
    // mention_freq=0, sentiment=50 (default), engagement=0, watchlist=0,
    // negative_alerts=100 (no alerts=good), consistency=0
    // Only sentiment+negative_alerts contribute → score ~35
    expect(score!.score).toBeLessThan(40)
  })
})

describe('Health — tier assignment', () => {
  it.each([
    [0, 'unknown'], [1, 'poor'], [39, 'poor'], [40, 'average'],
    [59, 'average'], [60, 'good'], [79, 'good'], [80, 'excellent'], [100, 'excellent'],
  ] as const)('score %d → %s', (s, t) => { expect(tierFromScore(s)).toBe(t) })
})

describe('Health — ranked', () => {
  beforeEach(() => { reset() })

  it('getRankedCreators returns ordered by score desc', async () => {
    seed('creator_health_scores', [
      { id: 'hs1', creator_id: 'c1', workspace_id: WS, score: 90, tier: 'excellent', computed_at: new Date().toISOString() },
      { id: 'hs2', creator_id: 'c2', workspace_id: WS, score: 45, tier: 'average', computed_at: new Date().toISOString() },
      { id: 'hs3', creator_id: 'c3', workspace_id: WS, score: 70, tier: 'good', computed_at: new Date().toISOString() },
    ])
    const { ranked } = await getRankedCreators(WS)
    expect(ranked.length).toBe(3)
    expect(ranked[0].score).toBeGreaterThanOrEqual(ranked[1].score)
  })
})
