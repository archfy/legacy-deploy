/* eslint-disable @typescript-eslint/no-explicit-any */
// ═══════════════════════════════════════════════════════════════════════
// Social Scan — Full Integration Cycle Test
// Uses stateful DB mock to prove:
//   scheduler → fetch → pipeline → dedup → persist → cursor update → rescan
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const WS = 'a0000000-0000-4000-8000-555555555555'

describe('Full Scan Cycle — stateful DB integration', () => {
  const db = createStatefulDb()

  beforeEach(() => {
    vi.resetModules()
    db.reset()

    // Seed workspace integration (Block 1)
    db.seed('workspace_integrations', [{
      id: 'int-001',
      workspace_id: WS,
      provider: 'meta_ads',
      status: 'connected_ready',
      credentials_encrypted: 'mock-access-token',
      metadata: { ig_user_id: 'ig_12345', access_token: 'mock-access-token' },
      token_expires_at: new Date(Date.now() + 86400000).toISOString(),
    }])

    // Seed active watchlist with keywords + creators
    db.seed('social_watchlists', [{
      id: 'wl-001',
      workspace_id: WS,
      name: 'Denavita Monitor',
      status: 'active',
      scan_cursor: '',
      last_scan_at: null,
      last_scan_status: 'never',
      last_scan_mentions_count: 0,
    }])
    db.seed('social_watch_keywords', [
      { id: 'kw-001', watchlist_id: 'wl-001', keyword: 'denavita', match_type: 'contains' },
    ])
    db.seed('social_watch_creators', [
      { id: 'wc-001', watchlist_id: 'wl-001', handle: 'fitcreator' },
    ])

    // Mock supabase
    vi.doMock('@/lib/supabase/admin', () => ({
      createAdminClient: () => db.client,
    }))

    // Mock token-crypto (no real encryption in tests)
    vi.doMock('@/lib/integrations/token-crypto', () => ({
      decryptToken: (v: string) => v,
      isEncryptionEnabled: () => false,
    }))
  })

  it('scan creates mentions from keyword match + updates watchlist status', async () => {
    const { scanWatchlist } = await import('@/lib/social-listening/ingestion/engine')

    const posts = [{
      id: 'ig_post_001',
      platform: 'instagram',
      caption: 'Amei o suplemento da denavita! Produto incrível',
      timestamp: '2025-03-15T10:00:00Z',
      username: 'fan_user',
      user_id: 'uid_fan',
      like_count: 100,
      comments_count: 10,
    }]

    const result = await scanWatchlist(WS, 'wl-001', posts)

    // Mention was created
    expect(result.mentions_created).toBeGreaterThanOrEqual(1)

    // Mentions persisted in DB
    const mentions = db.getTable('social_mentions')
    expect(mentions.length).toBeGreaterThanOrEqual(1)
    const m = mentions[0] as Record<string, unknown>
    expect(m.workspace_id).toBe(WS)
    expect(m.mention_type).toBe('keyword')
    expect(m.matched_term).toBe('denavita')

    // Watchlist scan status updated
    const wls = db.getTable('social_watchlists')
    const wl = wls[0] as Record<string, unknown>
    expect(wl.last_scan_at).toBeTruthy()
    expect(wl.last_scan_status).toBe('success')
    expect(wl.last_scan_mentions_count).toBeGreaterThanOrEqual(1)
  })

  it('rescan with same posts → dedup via ingest_events → 0 new mentions', async () => {
    const { scanWatchlist } = await import('@/lib/social-listening/ingestion/engine')

    const posts = [{
      id: 'ig_rescan_001',
      platform: 'instagram',
      caption: 'Denavita é top demais',
      timestamp: '2025-03-16T10:00:00Z',
      username: 'repeat_user',
      user_id: 'uid_rep',
    }]

    // First scan
    const first = await scanWatchlist(WS, 'wl-001', posts)
    expect(first.mentions_created).toBeGreaterThanOrEqual(1)

    // Ingest events recorded
    const events = db.getTable('social_ingest_events')
    expect(events.length).toBeGreaterThanOrEqual(1)

    // Rescan same posts
    const second = await scanWatchlist(WS, 'wl-001', posts)
    expect(second.mentions_skipped).toBeGreaterThanOrEqual(1)
    expect(second.mentions_created).toBe(0)
  })

  it('creator match creates mention with @handle', async () => {
    const { scanWatchlist } = await import('@/lib/social-listening/ingestion/engine')

    const posts = [{
      id: 'ig_creator_001',
      platform: 'instagram',
      caption: 'Meu treino do dia',
      timestamp: '2025-03-15T11:00:00Z',
      username: 'fitcreator',
      user_id: 'uid_fit',
      like_count: 500,
    }]

    const result = await scanWatchlist(WS, 'wl-001', posts)
    expect(result.mentions_created).toBeGreaterThanOrEqual(1)

    const mentions = db.getTable('social_mentions')
    const creatorMention = mentions.find((m: any) => m.mention_type === 'creator')
    expect(creatorMention).toBeDefined()
    expect(creatorMention!.matched_term).toBe('@fitcreator')
  })

  it('connector validation checks 6 points against Block 1 data', async () => {
    const { validateConnector } = await import('@/lib/social-listening/connector-validation')

    // Valid connector
    const valid = await validateConnector(WS, 'instagram')
    expect(valid.valid).toBe(true)
    expect(valid.checks.integration_exists).toBe(true)
    expect(valid.checks.status_allows_scan).toBe(true)
    expect(valid.checks.has_credentials).toBe(true)

    // Invalid: no integration for tiktok
    const invalid = await validateConnector(WS, 'tiktok')
    expect(invalid.valid).toBe(false)
    expect(invalid.checks.integration_exists).toBe(false)
  })

  it('provider registry supports instagram and tiktok', async () => {
    await import('@/lib/social-listening/providers/init')
    const { getSupportedPlatforms, getProvider } = await import('@/lib/social-listening/providers/registry')

    const platforms = getSupportedPlatforms()
    expect(platforms).toContain('instagram')
    expect(platforms).toContain('tiktok')

    const ig = getProvider('instagram')
    expect(ig).not.toBeNull()
    expect(ig!.integrationProvider).toBe('meta_ads')
    expect(ig!.requiredMetadata).toContain('ig_user_id')

    const tk = getProvider('tiktok')
    expect(tk).not.toBeNull()
    expect(tk!.integrationProvider).toBe('tiktok_ads')
  })
})
