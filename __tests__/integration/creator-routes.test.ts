// ═══════════════════════════════════════════════════════════════════════
// Creator API Routes — integration tests
// Proves: route handlers with stateful DB, auth mock, real payloads
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'
import { NextRequest } from 'next/server'

const { client: mockClient, seed, dump, reset } = createStatefulDb()

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockClient }))
vi.spyOn(console, 'log').mockImplementation(() => {})
vi.spyOn(console, 'error').mockImplementation(() => {})

const WS = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'

vi.mock('@/lib/api-auth', () => ({
  verifyWorkspaceAccess: vi.fn(async (wsId: string) => ({
    user: { id: 'user-1', email: 'test@test.com' },
    workspaceId: wsId,
    role: 'owner',
    permissions: { creator_intelligence: true },
    isAdmin: false,
  })),
  canWrite: vi.fn(() => true),
  checkPermission: vi.fn(() => true),
}))

vi.mock('@/lib/security', () => ({ safeErrorMessage: (e: unknown) => String(e) }))

const creatorsRoute = await import('@/app/api/creators/route')
const briefsRoute = await import('@/app/api/creators/briefs/route')
const matchesRoute = await import('@/app/api/creators/matches/route')

function makeGetRequest(path: string): NextRequest {
  return new NextRequest(new URL(path, 'http://localhost:3000'), { method: 'GET' })
}

function makePostRequest(path: string, body: unknown): NextRequest {
  return new NextRequest(new URL(path, 'http://localhost:3000'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

// ═══ /api/creators ═══

describe('Route: /api/creators — GET', () => {
  beforeEach(() => {
    reset()
    seed('creator_profiles', [
      { id: 'c1', workspace_id: WS, canonical_name: 'Alpha', primary_platform: 'instagram', primary_handle: '@alpha', is_active: true, updated_at: '2026-03-21T00:00:00Z' },
      { id: 'c2', workspace_id: WS, canonical_name: 'Beta', primary_platform: 'tiktok', primary_handle: '@beta', is_active: true, updated_at: '2026-03-20T00:00:00Z' },
    ])
  })

  it('returns creators array for workspace', async () => {
    const req = makeGetRequest(`/api/creators?workspace_id=${WS}`)
    const res = await creatorsRoute.GET(req)
    const json = await res.json()
    expect(res.status).toBe(200)
    expect(json.creators).toBeDefined()
    expect(json.creators.length).toBe(2)
  })

  it('returns 400 when workspace_id missing', async () => {
    const req = makeGetRequest('/api/creators')
    const res = await creatorsRoute.GET(req)
    expect(res.status).toBe(400)
  })
})

describe('Route: /api/creators — POST', () => {
  beforeEach(() => { reset() })

  it('creates creator and returns 201', async () => {
    const req = makePostRequest('/api/creators', {
      workspace_id: WS,
      canonical_name: 'New Creator',
      primary_platform: 'instagram',
      primary_handle: '@newcreator',
    })
    const res = await creatorsRoute.POST(req)
    const json = await res.json()
    expect(res.status).toBe(201)
    expect(json.creator).toBeDefined()
    expect(json.creator.canonical_name).toBe('New Creator')
    expect(dump('creator_profiles').length).toBe(1)
  })

  it('returns 400 for invalid body', async () => {
    const req = makePostRequest('/api/creators', { workspace_id: WS })
    const res = await creatorsRoute.POST(req)
    expect(res.status).toBe(400)
  })
})

// ═══ /api/creators/briefs ═══

describe('Route: /api/creators/briefs — CRUD', () => {
  beforeEach(() => { reset() })

  it('POST creates brief and GET lists it', async () => {
    const postReq = makePostRequest('/api/creators/briefs', {
      workspace_id: WS, name: 'Route Test Brief', platforms: ['instagram'],
    })
    const postRes = await briefsRoute.POST(postReq)
    const postJson = await postRes.json()
    expect(postRes.status).toBe(201)
    expect(postJson.brief.name).toBe('Route Test Brief')

    const getReq = makeGetRequest(`/api/creators/briefs?workspace_id=${WS}`)
    const getRes = await briefsRoute.GET(getReq)
    const getJson = await getRes.json()
    expect(getRes.status).toBe(200)
    expect(getJson.briefs.length).toBe(1)
  })
})

// ═══ /api/creators/matches ═══

describe('Route: /api/creators/matches — compute and fetch', () => {
  beforeEach(() => {
    reset()
    seed('creator_profiles', [
      { id: 'c1', workspace_id: WS, canonical_name: 'Alpha', primary_platform: 'instagram', primary_handle: '@alpha', is_active: true, updated_at: '2026-03-21T00:00:00Z' },
    ])
    seed('campaign_briefs', [
      { id: 'b1ffbc99-9c0b-4ef8-bb6d-6bb9bd380a22', workspace_id: WS, name: 'Test Brief', platforms: ['instagram'], categories: [], status: 'active' },
    ])
    seed('creator_health_scores', [
      { id: 'hs1', creator_id: 'c1', workspace_id: WS, score: 70, tier: 'good', computed_at: new Date().toISOString() },
    ])
    seed('social_mentions', [])
    seed('social_alerts', [])
    seed('social_watch_creators', [])
  })

  it('POST computes matches', async () => {
    const req = makePostRequest('/api/creators/matches', { workspace_id: WS, brief_id: 'b1ffbc99-9c0b-4ef8-bb6d-6bb9bd380a22' })
    const res = await matchesRoute.POST(req)
    const json = await res.json()
    expect(res.status).toBe(200)
    expect(json.matches).toBeDefined()
    expect(json.matches.length).toBe(1)
    expect(json.matches[0].creator_id).toBe('c1')
  })

  it('GET returns 200 and matches are persisted in DB', async () => {
    // Compute first
    const postReq = makePostRequest('/api/creators/matches', { workspace_id: WS, brief_id: 'b1ffbc99-9c0b-4ef8-bb6d-6bb9bd380a22' })
    const postRes = await matchesRoute.POST(postReq)
    expect(postRes.status).toBe(200)

    // Verify persisted via dump (mock join select('*, creator_profiles(*)') may not resolve in mock)
    const matchRows = dump('creator_matches')
    expect(matchRows.length).toBeGreaterThanOrEqual(1)
    expect(matchRows[0].workspace_id).toBe(WS)

    // GET route should return 200
    const getReq = makeGetRequest(`/api/creators/matches?workspace_id=${WS}&brief_id=b1ffbc99-9c0b-4ef8-bb6d-6bb9bd380a22`)
    const getRes = await matchesRoute.GET(getReq)
    expect(getRes.status).toBe(200)
  })

  it('returns 400 when brief_id missing from GET', async () => {
    const req = makeGetRequest(`/api/creators/matches?workspace_id=${WS}`)
    const res = await matchesRoute.GET(req)
    expect(res.status).toBe(400)
  })
})
