/* eslint-disable @typescript-eslint/no-explicit-any */
// ═══════════════════════════════════════════════════════════════════════
// Social Listening — Stateful Pipeline Tests (Flows G/H/I)
//
// Flow G: write watchlist → scan posts → read mentions persisted
// Flow H: scan with negative mentions → alert rule fires → alert persisted
// Flow I: scan → cursor updated → rescan with new cursor → no duplicates
//
// Uses real stateful DB (same pattern as marketplace-persistence.test.ts)
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const WS = 'a0000000-0000-4000-8000-ffffffffffff'

describe('Flow G — write watchlist → scan → read mentions', () => {
  const db = createStatefulDb()

  beforeEach(() => {
    vi.resetModules()
    db.reset()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    vi.doMock('@/lib/integrations/token-crypto', () => ({ decryptToken: (v: string) => v, isEncryptionEnabled: () => false }))
  })

  it('G1: watchlist with keywords → scan posts → mentions appear in DB', async () => {
    // WRITE: seed watchlist + keywords
    db.seed('social_watchlists', [{
      id: 'a0000000-0000-4000-8000-000000000g01',
      workspace_id: WS, name: 'Flow G WL', status: 'active',
      scan_cursor: '', last_scan_at: null, last_scan_status: 'never',
      last_scan_mentions_count: 0, last_scan_error: null,
    }])
    db.seed('social_watch_keywords', [
      { id: 'kw-g1', watchlist_id: 'a0000000-0000-4000-8000-000000000g01', keyword: 'creatina', match_type: 'contains' },
    ])
    db.seed('social_watch_creators', [])
    db.seed('social_alert_rules', [])

    // SCAN
    const { scanWatchlist } = await import('@/lib/social-listening/ingestion/engine')
    const result = await scanWatchlist(WS, 'a0000000-0000-4000-8000-000000000g01', [
      { id: 'p-g1', platform: 'instagram', caption: 'Melhor creatina do mercado!', timestamp: '2025-03-20T10:00:00Z', username: 'user_g1' },
      { id: 'p-g2', platform: 'instagram', caption: 'Dia de treino sem suplemento', timestamp: '2025-03-20T11:00:00Z', username: 'user_g2' },
    ])

    expect(result.mentions_created).toBe(1) // only p-g1 matches 'creatina'
    expect(result.mentions_skipped).toBe(0)

    // READ: mentions persisted
    const mentions = db.getTable('social_mentions')
    expect(mentions.length).toBe(1)
    const m = mentions[0] as any
    expect(m.matched_term).toBe('creatina')
    expect(m.workspace_id).toBe(WS)
    expect(m.mention_type).toBe('keyword')
    expect(m.sentiment).toBe('positive') // "Melhor" triggers positive

    // Watchlist status updated
    const wls = db.getTable('social_watchlists')
    expect((wls[0] as any).last_scan_status).toBe('success')
    expect((wls[0] as any).last_scan_mentions_count).toBe(1)
  })

  it('G2: scan with creator monitor → creator mention persisted', async () => {
    db.seed('social_watchlists', [{
      id: 'a0000000-0000-4000-8000-000000000g02',
      workspace_id: WS, name: 'Creator WL', status: 'active',
      scan_cursor: '', last_scan_at: null, last_scan_status: 'never',
      last_scan_mentions_count: 0, last_scan_error: null,
    }])
    db.seed('social_watch_keywords', [])
    db.seed('social_watch_creators', [
      { id: 'wc-g1', watchlist_id: 'a0000000-0000-4000-8000-000000000g02', handle: 'gymshark' },
    ])
    db.seed('social_alert_rules', [])

    const { scanWatchlist } = await import('@/lib/social-listening/ingestion/engine')
    const result = await scanWatchlist(WS, 'a0000000-0000-4000-8000-000000000g02', [
      { id: 'p-gc1', platform: 'instagram', caption: 'New collection drop', timestamp: '2025-03-20T12:00:00Z', username: 'gymshark', user_id: 'uid-gs' },
      { id: 'p-gc2', platform: 'instagram', caption: 'My workout', timestamp: '2025-03-20T12:30:00Z', username: 'random_user' },
    ])

    expect(result.mentions_created).toBe(1) // only gymshark matches
    const mentions = db.getTable('social_mentions')
    const creatorMention = mentions.find((m: any) => m.mention_type === 'creator') as any
    expect(creatorMention).toBeDefined()
    expect(creatorMention.matched_term).toBe('@gymshark')
  })
})

describe('Flow H — scan negative mentions → alert rule fires → alert persisted', () => {
  const db = createStatefulDb()

  beforeEach(() => {
    vi.resetModules()
    db.reset()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    vi.doMock('@/lib/integrations/token-crypto', () => ({ decryptToken: (v: string) => v, isEncryptionEnabled: () => false }))
  })

  it('H1: negative sentiment mentions trigger alert when rule threshold met', async () => {
    db.seed('social_watchlists', [{
      id: 'a0000000-0000-4000-8000-000000000h01',
      workspace_id: WS, name: 'Alert WL', status: 'active',
      scan_cursor: '', last_scan_at: null, last_scan_status: 'never',
      last_scan_mentions_count: 0, last_scan_error: null,
    }])
    db.seed('social_watch_keywords', [
      { id: 'kw-h1', watchlist_id: 'a0000000-0000-4000-8000-000000000h01', keyword: 'produto', match_type: 'contains' },
    ])
    db.seed('social_watch_creators', [])
    db.seed('social_alert_rules', [{
      id: 'a0000000-0000-4000-8000-00000000rule',
      workspace_id: WS, rule_type: 'negative_sentiment',
      is_active: true, config_json: { threshold: 2 },
    }])
    db.seed('social_alerts', [])

    const { scanWatchlist } = await import('@/lib/social-listening/ingestion/engine')

    // Scan 3 negative posts
    await scanWatchlist(WS, 'a0000000-0000-4000-8000-000000000h01', [
      { id: 'p-h1', platform: 'instagram', caption: 'Péssimo produto, horrível', timestamp: '2025-03-20T10:00:00Z', username: 'u1' },
      { id: 'p-h2', platform: 'instagram', caption: 'Produto ruim, lixo total', timestamp: '2025-03-20T10:01:00Z', username: 'u2' },
      { id: 'p-h3', platform: 'instagram', caption: 'Nunca mais compro esse produto', timestamp: '2025-03-20T10:02:00Z', username: 'u3' },
    ])

    // Mentions persisted
    const mentions = db.getTable('social_mentions')
    expect(mentions.length).toBe(3)

    // Alert should have been triggered (3 negatives >= threshold 2)
    const alerts = db.getTable('social_alerts')
    expect(alerts.length).toBeGreaterThanOrEqual(1)
    const alert = alerts[0] as any
    expect(alert.severity).toBe('critical')
    expect(alert.workspace_id).toBe(WS)
  })
})

describe('Flow I — scan → cursor → rescan → no duplicates', () => {
  const db = createStatefulDb()

  beforeEach(() => {
    vi.resetModules()
    db.reset()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    vi.doMock('@/lib/integrations/token-crypto', () => ({ decryptToken: (v: string) => v, isEncryptionEnabled: () => false }))
  })

  it('I1: first scan persists → second scan same posts → all deduped', async () => {
    db.seed('social_watchlists', [{
      id: 'a0000000-0000-4000-8000-000000000i01',
      workspace_id: WS, name: 'Dedup WL', status: 'active',
      scan_cursor: '', last_scan_at: null, last_scan_status: 'never',
      last_scan_mentions_count: 0, last_scan_error: null,
    }])
    db.seed('social_watch_keywords', [
      { id: 'kw-i1', watchlist_id: 'a0000000-0000-4000-8000-000000000i01', keyword: 'whey', match_type: 'contains' },
    ])
    db.seed('social_watch_creators', [])
    db.seed('social_alert_rules', [])

    const posts = [
      { id: 'p-i1', platform: 'instagram', caption: 'Whey protein top!', timestamp: '2025-03-20T10:00:00Z', username: 'u1' },
      { id: 'p-i2', platform: 'instagram', caption: 'Melhor whey do mercado', timestamp: '2025-03-20T11:00:00Z', username: 'u2' },
    ]

    const { scanWatchlist } = await import('@/lib/social-listening/ingestion/engine')

    // First scan
    const r1 = await scanWatchlist(WS, 'a0000000-0000-4000-8000-000000000i01', posts)
    expect(r1.mentions_created).toBe(2)
    expect(r1.mentions_skipped).toBe(0)

    // Ingest events recorded
    const events = db.getTable('social_ingest_events')
    expect(events.length).toBe(2)

    // Second scan — same posts
    vi.resetModules()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    vi.doMock('@/lib/integrations/token-crypto', () => ({ decryptToken: (v: string) => v, isEncryptionEnabled: () => false }))

    const mod2 = await import('@/lib/social-listening/ingestion/engine')
    const r2 = await mod2.scanWatchlist(WS, 'a0000000-0000-4000-8000-000000000i01', posts)
    expect(r2.mentions_created).toBe(0)
    expect(r2.mentions_skipped).toBe(2)

    // Total mentions still 2, not 4
    expect(db.getTable('social_mentions').length).toBe(2)
  })

  it('I2: new posts after dedup → only new ones persisted', async () => {
    db.seed('social_watchlists', [{
      id: 'a0000000-0000-4000-8000-000000000i02',
      workspace_id: WS, name: 'Delta WL', status: 'active',
      scan_cursor: '', last_scan_at: null, last_scan_status: 'never',
      last_scan_mentions_count: 0, last_scan_error: null,
    }])
    db.seed('social_watch_keywords', [
      { id: 'kw-i2', watchlist_id: 'a0000000-0000-4000-8000-000000000i02', keyword: 'bcaa', match_type: 'contains' },
    ])
    db.seed('social_watch_creators', [])
    db.seed('social_alert_rules', [])

    const { scanWatchlist } = await import('@/lib/social-listening/ingestion/engine')

    // First batch
    const r1 = await scanWatchlist(WS, 'a0000000-0000-4000-8000-000000000i02', [
      { id: 'p-d1', platform: 'instagram', caption: 'BCAA incrível', timestamp: '2025-03-20T10:00:00Z', username: 'u1' },
    ])
    expect(r1.mentions_created).toBe(1)

    // Second batch — 1 old + 1 new
    vi.resetModules()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    vi.doMock('@/lib/integrations/token-crypto', () => ({ decryptToken: (v: string) => v, isEncryptionEnabled: () => false }))

    const mod2 = await import('@/lib/social-listening/ingestion/engine')
    const r2 = await mod2.scanWatchlist(WS, 'a0000000-0000-4000-8000-000000000i02', [
      { id: 'p-d1', platform: 'instagram', caption: 'BCAA incrível', timestamp: '2025-03-20T10:00:00Z', username: 'u1' },
      { id: 'p-d2', platform: 'instagram', caption: 'Novo BCAA sabor uva', timestamp: '2025-03-20T14:00:00Z', username: 'u2' },
    ])
    expect(r2.mentions_created).toBe(1) // only p-d2
    expect(r2.mentions_skipped).toBe(1) // p-d1 deduped

    // Total = 2
    expect(db.getTable('social_mentions').length).toBe(2)
  })
})
