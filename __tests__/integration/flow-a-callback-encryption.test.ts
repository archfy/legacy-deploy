// ═══════════════════════════════════════════════════════════════════════
// FLOW A: callback receives token → encrypts → persists to DB → status correct
//
// Tests the real route handler with mocked I/O (Supabase, external APIs, auth).
// Encryption runs for real (TOKEN_ENCRYPTION_KEY set).
// parseBody is mocked to bypass Request body stream issues in vitest.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createMockSupabase } from '../helpers/mock-supabase'
import { encryptToken, decryptToken } from '@/lib/integrations/token-crypto'

const TEST_KEY = 'FlowAIntegrationTestKey32Chars!!'
const FAKE_ACCESS_TOKEN = 'shpat_real_shopify_access_token_here_1234567890'
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _FAKE_DOMAIN = 'testshop.myshopify.com'
const WORKSPACE_ID = '00000000-aaaa-bbbb-cccc-111111111111'

// ── Mock setup ──

const mockDb = createMockSupabase()

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => mockDb.client,
}))

vi.mock('@/lib/api-auth', () => ({
  verifyWorkspaceAccess: vi.fn().mockResolvedValue({
    user: { id: 'user-1', email: 'test@test.com' },
    workspaceId: WORKSPACE_ID,
    role: 'owner',
    permissions: {},
    isAdmin: false,
  }),
  checkPermission: () => true,
  canWrite: () => true,
}))

// Mock parseBody to bypass Request body stream issues in vitest
vi.mock('@/lib/api-schemas', () => ({
  parseBody: vi.fn().mockResolvedValue({
    data: {
      workspace_id: '00000000-aaaa-bbbb-cccc-111111111111',
      domain: 'testshop.myshopify.com',
      access_token: 'shpat_real_shopify_access_token_here_1234567890',
    },
    error: null,
  }),
  schemas: { shopifyConnect: {} },
}))

// Mock fetch for Shopify API verification
const mockFetch = vi.fn()
/* eslint-disable @typescript-eslint/no-explicit-any */
vi.stubGlobal('fetch', mockFetch)

describe('Flow A — Callback → Encrypted Persistence', () => {
  beforeEach(() => {
    process.env.TOKEN_ENCRYPTION_KEY = TEST_KEY
    mockDb.reset()
    mockFetch.mockReset()
  })

  afterEach(() => {
    delete process.env.TOKEN_ENCRYPTION_KEY
  })

  it('shopify connect: token is encrypted before DB write, status is connected_ready', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ shop: { name: 'Test Store' } }),
    })

    const { POST } = await import('@/app/api/integrations/shopify/connect/route')

    const request = new Request('http://localhost/api/integrations/shopify/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })

    const response = await POST(request as any)
    const json = await response.json()

    // ── Assert: response is success ──
    expect(response.status).toBe(200)
    expect(json.error).toBeUndefined()

    // ── Assert: DB received an upsert on workspace_integrations ──
    const upsertOp = mockDb.getLastOp('workspace_integrations', 'upsert')
    expect(upsertOp).not.toBeNull()

    const row = upsertOp!.data as Record<string, unknown>

    // ── Assert: provider and workspace are correct ──
    expect(row.provider).toBe('shopify')
    expect(row.workspace_id).toBe(WORKSPACE_ID)

    // ── Assert: status is connected_ready ──
    expect(row.status).toBe('connected_ready')

    // ── Assert: token in DB is ENCRYPTED, not plaintext ──
    const dbToken = row.access_token as string
    expect(dbToken).toMatch(/^enc:v1:/)
    expect(dbToken).not.toContain(FAKE_ACCESS_TOKEN)

    // ── Assert: encrypted token decrypts back to original ──
    const decrypted = decryptToken(dbToken)
    expect(decrypted).toBe(FAKE_ACCESS_TOKEN)

    // ── Assert: account_name is set from Shopify API ──
    expect(row.account_name).toBe('Test Store')
  })

  it('shopify connect: encryption failure in production returns INT-CONFIG-001', async () => {
    delete process.env.TOKEN_ENCRYPTION_KEY
    ;(process.env as Record<string, string>).NODE_ENV = 'production'

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ shop: { name: 'Test Store' } }),
    })

    const { POST } = await import('@/app/api/integrations/shopify/connect/route')

    const request = new Request('http://localhost/api/integrations/shopify/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })

    const response = await POST(request as any)
    const json = await response.json()

    // ── Assert: returns structured error ──
    expect(response.status).toBe(500)
    expect(json.code).toBe('INT-CONFIG-001')
    expect(json.retryable).toBe(false)

    // ── Assert: NO upsert happened ──
    const upserts = mockDb.getOps('workspace_integrations', 'upsert')
    expect(upserts).toHaveLength(0)

    ;(process.env as Record<string, string>).NODE_ENV = 'test'
  })

  it('encrypt produces different ciphertexts for same token (random IV)', () => {
    const enc1 = encryptToken(FAKE_ACCESS_TOKEN)
    const enc2 = encryptToken(FAKE_ACCESS_TOKEN)
    expect(enc1).not.toBe(enc2)
    expect(decryptToken(enc1)).toBe(FAKE_ACCESS_TOKEN)
    expect(decryptToken(enc2)).toBe(FAKE_ACCESS_TOKEN)
  })

  it('legacy plaintext token in DB can be read without error', () => {
    expect(decryptToken('old_shopify_token_no_encryption')).toBe('old_shopify_token_no_encryption')
  })

  it('end-to-end roundtrip across all provider token formats', () => {
    const tokens = [
      'EAABsbCS1234567890_meta_long_lived',
      'ya29.google_access_token_here',
      '1//0google_refresh_token',
      'shpat_shopify_admin_api_token',
    ]
    for (const original of tokens) {
      const encrypted = encryptToken(original)
      expect(encrypted).toMatch(/^enc:v1:/)
      expect(encrypted).not.toContain(original)
      expect(decryptToken(encrypted)).toBe(original)
    }
  })
})
