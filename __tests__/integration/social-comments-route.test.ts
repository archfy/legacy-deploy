/* eslint-disable @typescript-eslint/no-explicit-any */
// ═══════════════════════════════════════════════════════════════════════
// T3 — Real route test: POST /api/social/comments/ingest
//
// Proves: real handler → comment persisted → duplicate ignored →
//         mention link preserved → sentiment computed
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const WS = 'a0000000-0000-4000-8000-333333333333'
const auth = { user: { id: 'u1' }, workspaceId: WS, role: 'owner', permissions: {}, isAdmin: false }

function mkReq(body: Record<string, unknown>) {
  const req = new Request('http://x/api/social/comments/ingest', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  })
  ;(req as any).nextUrl = new URL('http://x/api/social/comments/ingest')
  return req
}

describe('Route POST /api/social/comments/ingest — real handler', () => {
  const db = createStatefulDb()

  beforeEach(() => {
    vi.resetModules()
    db.reset()

    // Seed a mention to link comments to
    db.seed('social_mentions', [{
      id: 'a0000000-0000-4000-8000-cccccccccc01', workspace_id: WS, platform: 'instagram',
      media_id: 'ig_post_c1', mention_type: 'keyword', matched_term: 'proteina',
      status: 'new', created_at: new Date().toISOString(),
    }])

    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(auth), checkPermission: () => true }))
  })

  it('ingests comments → persisted → correct count returned', async () => {
    const { POST } = await import('@/app/api/social/comments/ingest/route')

    const res = await POST(mkReq({
      workspace_id: WS,
      mention_id: 'a0000000-0000-4000-8000-cccccccccc01',
      comments: [
        {
          source_id: 'c_001',
          author_username: 'fan1',
          author_name: 'Fan Um',
          text: 'Amei demais! Produto incrível',
          like_count: 12,
          published_at: '2025-03-20T12:00:00Z',
        },
        {
          source_id: 'c_002',
          author_username: 'fan2',
          text: 'Péssimo produto, horrível mesmo',
          published_at: '2025-03-20T12:05:00Z',
        },
        {
          source_id: 'c_003',
          author_username: 'fan3',
          text: 'Normal, nada demais',
          published_at: '2025-03-20T12:10:00Z',
        },
      ],
    }) as any)

    const json = await res.json()
    expect(json.ingested).toBe(3)
    expect(json.skipped).toBe(0)
    expect(json.errors).toHaveLength(0)

    // Comments persisted in DB
    const comments = db.getTable('social_comments')
    expect(comments).toHaveLength(3)

    // Check fields on first comment
    const c1 = comments.find((c: any) => c.source_id === 'c_001') as any
    expect(c1).toBeDefined()
    expect(c1.workspace_id).toBe(WS)
    expect(c1.mention_id).toBe('a0000000-0000-4000-8000-cccccccccc01')
    expect(c1.author_username).toBe('fan1')
    expect(c1.sentiment).toBe('positive') // "Amei" + "incrível"

    // Second comment should be negative
    const c2 = comments.find((c: any) => c.source_id === 'c_002') as any
    expect(c2.sentiment).toBe('negative') // "Péssimo"

    // Third comment should be neutral
    const c3 = comments.find((c: any) => c.source_id === 'c_003') as any
    expect(c3.sentiment).toBe('neutral')
  })

  it('duplicate comments → skipped on second ingest', async () => {
    const { POST } = await import('@/app/api/social/comments/ingest/route')

    const comments = [
      { source_id: 'c_dup1', author_username: 'user1', text: 'Nice!', published_at: '2025-03-20T13:00:00Z' },
      { source_id: 'c_dup2', author_username: 'user2', text: 'Great!', published_at: '2025-03-20T13:01:00Z' },
    ]

    // First ingest
    const res1 = await POST(mkReq({ workspace_id: WS, mention_id: 'a0000000-0000-4000-8000-cccccccccc01', comments }) as any)
    const j1 = await res1.json()
    expect(j1.ingested).toBe(2)
    expect(j1.skipped).toBe(0)

    // Second ingest — same comments
    vi.resetModules()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(auth), checkPermission: () => true }))

    const mod2 = await import('@/app/api/social/comments/ingest/route')
    const res2 = await mod2.POST(mkReq({ workspace_id: WS, mention_id: 'a0000000-0000-4000-8000-cccccccccc01', comments }) as any)
    const j2 = await res2.json()
    expect(j2.ingested).toBe(0)
    expect(j2.skipped).toBe(2)

    // Total in DB is still 2, not 4
    expect(db.getTable('social_comments')).toHaveLength(2)
  })

  it('comments without mention_id → still persisted (orphan comments)', async () => {
    const { POST } = await import('@/app/api/social/comments/ingest/route')

    const res = await POST(mkReq({
      workspace_id: WS,
      comments: [
        { source_id: 'c_orphan1', author_username: 'anon', text: 'Interesting', published_at: '2025-03-20T14:00:00Z' },
      ],
    }) as any)

    const json = await res.json()
    expect(json.ingested).toBe(1)

    const c = db.getTable('social_comments').find((c: any) => c.source_id === 'c_orphan1') as any
    expect(c).toBeDefined()
    expect(c.mention_id).toBeNull()
  })

  it('missing comments array → 400', async () => {
    const { POST } = await import('@/app/api/social/comments/ingest/route')
    const res = await POST(mkReq({ workspace_id: WS }) as any)
    expect(res.status).toBe(400)
  })

  it('missing workspace_id → 400', async () => {
    const { POST } = await import('@/app/api/social/comments/ingest/route')
    const res = await POST(mkReq({ comments: [] }) as any)
    expect(res.status).toBe(400)
  })
})
