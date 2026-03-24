/* eslint-disable @typescript-eslint/no-explicit-any */
// ═══════════════════════════════════════════════════════════════════════
// T1 — Real route test: POST /api/social/scan
//
// Proves: real handler → auth mock → stateful DB → engine real →
//         mention persisted → watchlist status updated → response correct
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const WS = 'a0000000-0000-4000-8000-111111111111'
const auth = { user: { id: 'u1' }, workspaceId: WS, role: 'owner', permissions: {}, isAdmin: false }

function mkReq(body: Record<string, unknown>) {
  const req = new Request('http://x/api/social/scan', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  })
  ;(req as any).nextUrl = new URL('http://x/api/social/scan')
  return req
}

describe('Route POST /api/social/scan — real handler', () => {
  const db = createStatefulDb()

  beforeEach(() => {
    vi.resetModules()
    db.reset()

    db.seed('workspace_integrations', [{
      id: 'a0000000-0000-4000-8000-000000000010', workspace_id: WS, provider: 'meta_ads',
      status: 'connected_ready', credentials_encrypted: 'tok123',
      metadata: { ig_user_id: 'ig_u1', access_token: 'tok123' },
      token_expires_at: new Date(Date.now() + 86400000).toISOString(),
    }])
    db.seed('social_watchlists', [{
      id: 'a0000000-0000-4000-8000-000000000001', workspace_id: WS, name: 'Test WL', status: 'active',
      scan_cursor: '', last_scan_at: null, last_scan_status: 'never',
      last_scan_mentions_count: 0, last_scan_error: null,
    }])
    db.seed('social_watch_keywords', [
      { id: 'kw-a0000000-0000-4000-8000-000000000001', watchlist_id: 'a0000000-0000-4000-8000-000000000001', keyword: 'proteina', match_type: 'contains' },
    ])
    db.seed('social_watch_creators', [])
    db.seed('social_alert_rules', [])

    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(auth), checkPermission: () => true }))
    vi.doMock('@/lib/integrations/token-crypto', () => ({
      decryptToken: (v: string) => v,
      isEncryptionEnabled: () => false,
    }))
  })

  it('scan with posts → mention persisted → response has counts', async () => {
    const { POST } = await import('@/app/api/social/scan/route')

    const res = await POST(mkReq({
      workspace_id: WS,
      watchlist_id: 'a0000000-0000-4000-8000-000000000001',
      platform: 'instagram',
      posts: [{
        id: 'ig_p1', platform: 'instagram',
        caption: 'Melhor proteina do mercado! Amei',
        timestamp: '2025-03-20T10:00:00Z',
        username: 'fan1', user_id: 'uid1',
        like_count: 80, comments_count: 5,
      }],
    }) as any)

    const json = await res.json()
    expect(json.success).toBe(true)
    expect(json.mentions_created).toBeGreaterThanOrEqual(1)
    expect(json.mentions_skipped).toBe(0)
    expect(json.duration_ms).toBeGreaterThanOrEqual(0)

    // Mention persisted in DB
    const mentions = db.getTable('social_mentions')
    expect(mentions.length).toBeGreaterThanOrEqual(1)
    expect((mentions[0] as any).matched_term).toBe('proteina')
    expect((mentions[0] as any).sentiment).toBe('positive') // "Amei"

    // Watchlist scan status updated
    const wls = db.getTable('social_watchlists')
    expect((wls[0] as any).last_scan_status).toBe('success')
    expect((wls[0] as any).last_scan_mentions_count).toBeGreaterThanOrEqual(1)
  })

  it('rescan same posts → dedup → 0 new mentions', async () => {
    const { POST } = await import('@/app/api/social/scan/route')

    const posts = [{
      id: 'ig_dup1', platform: 'instagram',
      caption: 'Proteina top demais',
      timestamp: '2025-03-20T11:00:00Z', username: 'fan2',
    }]

    // First scan
    const res1 = await POST(mkReq({ workspace_id: WS, watchlist_id: 'a0000000-0000-4000-8000-000000000001', platform: 'instagram', posts }) as any)
    const j1 = await res1.json()
    expect(j1.mentions_created).toBeGreaterThanOrEqual(1)

    // Rescan — same posts, same watchlist
    vi.resetModules()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(auth), checkPermission: () => true }))
    vi.doMock('@/lib/integrations/token-crypto', () => ({ decryptToken: (v: string) => v, isEncryptionEnabled: () => false }))

    const mod2 = await import('@/app/api/social/scan/route')
    const res2 = await mod2.POST(mkReq({ workspace_id: WS, watchlist_id: 'a0000000-0000-4000-8000-000000000001', platform: 'instagram', posts }) as any)
    const j2 = await res2.json()
    expect(j2.mentions_created).toBe(0)
    expect(j2.mentions_skipped).toBeGreaterThanOrEqual(1)
  })

  it('invalid connector → 422 with reason', async () => {
    // Remove integration to make connector invalid
    db.seed('workspace_integrations', [])

    const { POST } = await import('@/app/api/social/scan/route')
    const res = await POST(mkReq({ workspace_id: WS, watchlist_id: 'a0000000-0000-4000-8000-000000000001', platform: 'instagram', posts: [] }) as any)
    expect(res.status).toBe(422)
    const json = await res.json()
    expect(json.code).toContain('SL-READY')
  })

  it('missing workspace_id → 400', async () => {
    const { POST } = await import('@/app/api/social/scan/route')
    const res = await POST(mkReq({ watchlist_id: 'a0000000-0000-4000-8000-000000000001' }) as any)
    expect(res.status).toBe(400)
  })
})
