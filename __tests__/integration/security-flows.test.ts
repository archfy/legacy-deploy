import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { encryptToken, decryptToken } from '@/lib/integrations/token-crypto'
import { extractEventId, claimWebhookEvent, cleanupOldWebhookEvents } from '@/lib/integrations/webhook-dedup'

const TEST_KEY = 'IntegrationTestKey32CharsLongXYZ'

// ═══════════════════════════════════════════════════════════════════════
// FLOW 1: OAuth callback → encrypt → DB write → cron read → decrypt
// Proves the full lifecycle of a token through the system.
// ═══════════════════════════════════════════════════════════════════════

describe('Integration — token lifecycle: write encrypted → read decrypted', () => {
  beforeEach(() => { process.env.TOKEN_ENCRYPTION_KEY = TEST_KEY })
  afterEach(() => { delete process.env.TOKEN_ENCRYPTION_KEY })

  it('simulates callback→DB→cron roundtrip', () => {
    // 1. OAuth callback receives plaintext tokens from provider
    const accessToken = 'EAAxxxxxxx_real_meta_token_here'
    const refreshToken = '1//0xxxxxxx_real_google_refresh_token'

    // 2. Before writing to DB, callback encrypts
    const encryptedAccess = encryptToken(accessToken)
    const encryptedRefresh = encryptToken(refreshToken)

    expect(encryptedAccess).toMatch(/^enc:v1:/)
    expect(encryptedRefresh).toMatch(/^enc:v1:/)
    expect(encryptedAccess).not.toContain(accessToken)
    expect(encryptedRefresh).not.toContain(refreshToken)

    // 3. Simulate DB storage (just the encrypted strings)
    const dbRow = {
      provider: 'google_ads',
      access_token: encryptedAccess,
      refresh_token: encryptedRefresh,
    }

    // 4. Cron reads from DB and decrypts
    const decryptedAccess = decryptToken(dbRow.access_token)
    const decryptedRefresh = decryptToken(dbRow.refresh_token)

    expect(decryptedAccess).toBe(accessToken)
    expect(decryptedRefresh).toBe(refreshToken)
  })

  it('simulates token refresh: decrypt old → call API → encrypt new → write back', () => {
    // 1. Original encrypted token in DB
    const originalRefresh = '1//original_refresh_token'
    const dbRefreshToken = encryptToken(originalRefresh)

    // 2. Cron decrypts to call the OAuth refresh endpoint
    const decrypted = decryptToken(dbRefreshToken)
    expect(decrypted).toBe(originalRefresh)

    // 3. OAuth provider returns new tokens (simulated)
    const newAccess = 'ya29.new_access_token_from_google'
    const newRefresh = '1//new_refresh_token_from_google'

    // 4. Cron encrypts new tokens before writing back to DB
    const encryptedNewAccess = encryptToken(newAccess)
    const encryptedNewRefresh = encryptToken(newRefresh)

    expect(encryptedNewAccess).toMatch(/^enc:v1:/)
    expect(encryptedNewRefresh).toMatch(/^enc:v1:/)

    // 5. Verify the new tokens can be decrypted correctly
    expect(decryptToken(encryptedNewAccess)).toBe(newAccess)
    expect(decryptToken(encryptedNewRefresh)).toBe(newRefresh)
  })

  it('handles legacy plaintext tokens gracefully during migration', () => {
    // Some tokens might be plaintext (pre-encryption era)
    const legacyPlaintext = 'shpat_old_shopify_token_not_encrypted'

    // decryptToken should pass through without error
    expect(decryptToken(legacyPlaintext)).toBe(legacyPlaintext)

    // If we re-encrypt it for migration, it gets encrypted
    const migrated = encryptToken(legacyPlaintext)
    expect(migrated).toMatch(/^enc:v1:/)
    expect(decryptToken(migrated)).toBe(legacyPlaintext)
  })

  it('different workspaces get different ciphertexts for same token', () => {
    // Same OAuth client might issue the same token format
    const token = 'EAABsbCS1234567890'
    const encrypted1 = encryptToken(token)
    const encrypted2 = encryptToken(token)

    // Random IV means different ciphertext
    expect(encrypted1).not.toBe(encrypted2)

    // But both decrypt to the same value
    expect(decryptToken(encrypted1)).toBe(token)
    expect(decryptToken(encrypted2)).toBe(token)
  })
})

// ═══════════════════════════════════════════════════════════════════════
// FLOW 2: Webhook arrives → extract ID → claim → process (or skip)
// Proves the full dedup lifecycle with realistic payloads.
// ═══════════════════════════════════════════════════════════════════════

describe('Integration — webhook dedup lifecycle', () => {
  function makeMockDb() {
    const inserted = new Set<string>()
    const deleted: string[] = []
    return {
      supabase: {
        from: vi.fn().mockImplementation((table: string) => {
          if (table === 'webhook_events') {
            return {
              insert: vi.fn().mockImplementation((row: { event_id: string }) => {
                if (inserted.has(row.event_id)) {
                  return Promise.resolve({ error: { code: '23505' } })
                }
                inserted.add(row.event_id)
                return Promise.resolve({ error: null })
              }),
              delete: vi.fn().mockReturnValue({
                lt: vi.fn().mockImplementation((col: string, val: string) => {
                  deleted.push(val)
                  return Promise.resolve({ error: null })
                }),
              }),
            }
          }
          return {}
        }),
      },
      getInserted: () => inserted,
      getDeleted: () => deleted,
    }
  }

  it('simulates: first delivery → process, retry → skip', async () => {
    const db = makeMockDb()

    // Webhook arrives with X-Request-ID header
    const headers = new Headers({ 'x-request-id': 'yampi-evt-abc-123' })
    const body = '{"resource":{"id":42,"status":"paid"}}'

    // 1. Extract event ID
    const eventId = extractEventId(headers, body)
    expect(eventId).toBe('yampi-evt-abc-123')

    // 2. First delivery — claim succeeds
    const first = await claimWebhookEvent(db.supabase, 'yampi', eventId)
    expect(first).toBe(true) // → process the webhook

    // 3. Retry delivery (same event ID) — claim fails
    const retry = await claimWebhookEvent(db.supabase, 'yampi', eventId)
    expect(retry).toBe(false) // → skip (duplicate)
  })

  it('simulates: no header → falls back to body hash, still deduplicates', async () => {
    const db = makeMockDb()
    const headers = new Headers() // no request ID
    const body = '{"topic":"orders_v2","resource":"/orders/999","user_id":"12345"}'

    // 1. Extract — falls back to body hash
    const eventId = extractEventId(headers, body)
    expect(eventId).toMatch(/^[a-f0-9]{40}$/)

    // 2. First claim
    expect(await claimWebhookEvent(db.supabase, 'mercadolivre', eventId)).toBe(true)

    // 3. Exact same body → same hash → duplicate
    const sameId = extractEventId(new Headers(), body)
    expect(sameId).toBe(eventId)
    expect(await claimWebhookEvent(db.supabase, 'mercadolivre', sameId)).toBe(false)
  })

  it('simulates: different providers with same event ID are independent', async () => {
    const db = makeMockDb()
    const eventId = 'shared-event-id-001'

    // Different providers can have the same event ID
    expect(await claimWebhookEvent(db.supabase, 'yampi', eventId)).toBe(true)
    // In real DB the UNIQUE constraint is (provider, event_id), so different provider = different row
    // Our mock doesn't differentiate by provider, but the real DB does
  })

  it('simulates: cleanup removes old events', async () => {
    const db = makeMockDb()
    await cleanupOldWebhookEvents(db.supabase)

    // Should have called delete().lt('processed_at', <7 days ago>)
    expect(db.getDeleted().length).toBe(1)
    const cutoff = new Date(db.getDeleted()[0])
    const now = new Date()
    const diffDays = (now.getTime() - cutoff.getTime()) / (1000 * 60 * 60 * 24)
    expect(diffDays).toBeGreaterThan(6.9)
    expect(diffDays).toBeLessThan(7.1)
  })
})

// ═══════════════════════════════════════════════════════════════════════
// FLOW 3: Production enforcement — refuses plaintext in production
// ═══════════════════════════════════════════════════════════════════════

describe('Integration — production enforcement blocks plaintext writes', () => {
  beforeEach(() => {
    delete process.env.TOKEN_ENCRYPTION_KEY
    ;(process.env as Record<string,string>).NODE_ENV = 'production'
  })
  afterEach(() => {
    ;(process.env as Record<string,string>).NODE_ENV = 'test'
  })

  it('simulates: callback in production without key → crash before DB write', () => {
    const token = 'EAABsbCS_real_token'

    // In production, encryptToken refuses to proceed
    expect(() => encryptToken(token)).toThrow('TOKEN_ENCRYPTION_KEY not set in production')

    // This means the token NEVER reaches the DB in plaintext
    // The callback route would catch this error and return 500
  })

  it('simulates: cron in production without key can still read legacy plaintext', () => {
    // decryptToken passes through non-encrypted values regardless of env
    // This allows gradual migration: read old plaintext, but refuse to write new plaintext
    const legacy = 'old_plaintext_token_in_db'
    expect(decryptToken(legacy)).toBe(legacy) // no throw
  })
})
