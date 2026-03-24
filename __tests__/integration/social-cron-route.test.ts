/* eslint-disable @typescript-eslint/no-explicit-any */
// ═══════════════════════════════════════════════════════════════════════
// T2 — Real route test: GET /api/cron/social-sync
//
// Proves: real handler → scheduler real → connector validation →
//         watchlist processed → mention persisted → cursor updated →
//         second run idempotent
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const WS = 'a0000000-0000-4000-8000-222222222222'

const CRON_SECRET = process.env.CRON_SECRET || 'test-cron-secret'

function mkReq(headers: Record<string, string> = {}) {
  const defaultHeaders = { authorization: `Bearer ${CRON_SECRET}`, ...headers }
  const req = new Request('http://x/api/cron/social-sync', { method: 'GET' })
  ;(req as any).nextUrl = new URL('http://x/api/cron/social-sync')
  // Mock headers
  const h = new Headers(defaultHeaders)
  Object.defineProperty(req, 'headers', { get: () => h })
  return req
}

describe('Route GET /api/cron/social-sync — real handler', () => {
  const db = createStatefulDb()

  beforeEach(() => {
    vi.resetModules()
    db.reset()
    process.env.CRON_SECRET = 'test-cron-secret'

    db.seed('workspace_integrations', [{
      id: 'int-c1', workspace_id: WS, provider: 'meta_ads',
      status: 'connected_ready', credentials_encrypted: 'cron-tok',
      metadata: { ig_user_id: 'ig_cron', access_token: 'cron-tok' },
      token_expires_at: new Date(Date.now() + 86400000).toISOString(),
    }])
    db.seed('social_watchlists', [{
      id: 'wl-c1', workspace_id: WS, name: 'Cron WL', status: 'active',
      scan_cursor: '', last_scan_at: null, last_scan_status: 'never',
      last_scan_mentions_count: 0, last_scan_error: null,
    }])
    db.seed('social_watch_keywords', [
      { id: 'kw-c1', watchlist_id: 'wl-c1', keyword: 'whey', match_type: 'contains' },
    ])
    db.seed('social_watch_creators', [])
    db.seed('social_alert_rules', [])

    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    vi.doMock('@/lib/integrations/token-crypto', () => ({
      decryptToken: (v: string) => v,
      isEncryptionEnabled: () => false,
    }))

    // Mock the provider fetch to return controlled posts
    vi.doMock('@/lib/social-listening/providers/fetch', () => ({
      fetchFromProvider: vi.fn().mockResolvedValue({
        posts: [{
          id: 'cron_post_1', platform: 'instagram',
          caption: 'Whey protein isolado incrível',
          timestamp: '2025-03-20T08:00:00Z',
          username: 'athlete1', user_id: 'uid_a1',
          like_count: 300, comments_count: 20,
        }],
        next_cursor: 'cursor_page2',
        has_more: true,
      }),
    }))
  })

  it('cron processes active watchlists → mentions created → cursor updated', async () => {
    const { GET } = await import('@/app/api/cron/social-sync/route')
    const res = await GET(mkReq() as any)
    const json = await res.json()

    expect(json.workspaces_processed).toBe(1)
    expect(json.results).toHaveLength(1)
    expect(json.results[0].workspace_id).toBe(WS)
    expect(json.results[0].mentions_created).toBeGreaterThanOrEqual(1)

    // Mention persisted
    const mentions = db.getTable('social_mentions')
    expect(mentions.length).toBeGreaterThanOrEqual(1)
    expect((mentions[0] as any).matched_term).toBe('whey')

    // Watchlist scan status updated
    const wls = db.getTable('social_watchlists')
    expect((wls[0] as any).last_scan_status).toBe('success')

    // Cursor updated for next delta sync
    expect((wls[0] as any).scan_cursor).toBe('cursor_page2')
  })

  it('second cron run → dedup → 0 new mentions', async () => {
    // First run
    const mod1 = await import('@/app/api/cron/social-sync/route')
    await mod1.GET(mkReq() as any)
    const firstMentions = db.getTable('social_mentions').length

    // Second run (same posts via mock)
    vi.resetModules()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    vi.doMock('@/lib/integrations/token-crypto', () => ({ decryptToken: (v: string) => v, isEncryptionEnabled: () => false }))
    vi.doMock('@/lib/social-listening/providers/fetch', () => ({
      fetchFromProvider: vi.fn().mockResolvedValue({
        posts: [{
          id: 'cron_post_1', platform: 'instagram',
          caption: 'Whey protein isolado incrível',
          timestamp: '2025-03-20T08:00:00Z', username: 'athlete1',
        }],
        next_cursor: 'cursor_page2',
        has_more: true,
      }),
    }))

    const mod2 = await import('@/app/api/cron/social-sync/route')
    const res2 = await mod2.GET(mkReq() as any)
    const json2 = await res2.json()

    // No new mentions (dedup hit)
    expect(json2.results[0].mentions_created).toBe(0)
    expect(db.getTable('social_mentions').length).toBe(firstMentions)
  })

  it('no active watchlists → 0 processed', async () => {
    db.seed('social_watchlists', []) // empty

    const { GET } = await import('@/app/api/cron/social-sync/route')
    const res = await GET(mkReq() as any)
    const json = await res.json()
    expect(json.workspaces_processed).toBe(0)
  })

  it('cron with CRON_SECRET rejects bad auth', async () => {
    process.env.CRON_SECRET = 'test-secret-123'

    const { GET } = await import('@/app/api/cron/social-sync/route')
    const res = await GET(mkReq({ authorization: 'Bearer wrong' }) as any)
    expect(res.status).toBe(401)

    delete process.env.CRON_SECRET
  })
})
