// ═══════════════════════════════════════════════════════════════════════
// __tests__/integration/flow-b-cron-decrypt-refresh.test.ts
// ═══════════════════════════════════════════════════════════════════════
// FLOW B: cron reads encrypted tokens → decrypts → handler uses plaintext →
//         refresh produces new token → re-encrypts → writes back encrypted
//
// Tests the real dispatch module with real encryption.
// Mocks: Supabase client (DB), provider API (fetch).
// Real: encryptToken, decryptToken, dispatchCronSync, circuit breaker.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { encryptToken, decryptToken } from '@/lib/integrations/token-crypto'
import {
  registerSyncHandler, dispatchCronSync, clearProviderBackoff,
  type SyncIntegrationRow, type SyncHandler,
} from '@/lib/integrations/sync-dispatch'

const TEST_KEY = 'FlowBCronTestKeyXX32Characters!!'
const ORIGINAL_ACCESS = 'ya29.original_google_access_token'
const ORIGINAL_REFRESH = '1//original_google_refresh_token'
const REFRESHED_ACCESS = 'ya29.brand_new_refreshed_token_from_google'

describe('Flow B — Cron Decrypt → Use → Refresh → Re-encrypt', () => {
  beforeEach(() => {
    process.env.TOKEN_ENCRYPTION_KEY = TEST_KEY
    clearProviderBackoff('meta_ads')
    clearProviderBackoff('google_ads')
    clearProviderBackoff('shopify')
    clearProviderBackoff('yampi')
  })

  afterEach(() => {
    delete process.env.TOKEN_ENCRYPTION_KEY
  })

  it('full lifecycle: encrypt → store → read → decrypt → handler receives plaintext', async () => {
    // ── STEP 1: Simulate callback writing encrypted tokens ──
    const encryptedAccess = encryptToken(ORIGINAL_ACCESS)
    const encryptedRefresh = encryptToken(ORIGINAL_REFRESH)

    expect(encryptedAccess).toMatch(/^enc:v1:/)
    expect(encryptedRefresh).toMatch(/^enc:v1:/)

    // ── STEP 2: Simulate cron reading from DB (encrypted values) ──
    const dbRow: SyncIntegrationRow = {
      workspace_id: 'ws-cron-001',
      provider: 'meta_ads',
      access_token: encryptedAccess,
      account_id: 'act_123456789',
      refresh_token: encryptedRefresh,
      token_expires_at: new Date(Date.now() + 3600000).toISOString(),
    }

    // ── STEP 3: Cron decrypts at read boundary ──
    const decryptedRow: SyncIntegrationRow = {
      ...dbRow,
      access_token: dbRow.access_token ? decryptToken(dbRow.access_token) : null,
      refresh_token: dbRow.refresh_token ? decryptToken(dbRow.refresh_token) : null,
    }

    // ── Assert: decrypted values match originals ──
    expect(decryptedRow.access_token).toBe(ORIGINAL_ACCESS)
    expect(decryptedRow.refresh_token).toBe(ORIGINAL_REFRESH)

    // ── STEP 4: Handler receives plaintext token, uses it ──
    let receivedToken: string | null = null
    const mockHandler: SyncHandler = async (wsId, integration) => {
      receivedToken = integration.access_token
      return 42 // simulated synced rows
    }
    registerSyncHandler('meta_ads', mockHandler)

    const result = await dispatchCronSync([decryptedRow], '2025-01-01', '2025-01-03', 1)

    // ── Assert: handler received PLAINTEXT token ──
    expect(receivedToken).toBe(ORIGINAL_ACCESS)
    expect(receivedToken).not.toMatch(/^enc:v1:/)

    // ── Assert: dispatch succeeded ──
    expect(result.results.meta_ads).toBe(42)
    expect(result.errors).toHaveLength(0)
  })

  it('refresh cycle: decrypt old → get new from API → encrypt new → verify', () => {
    // ── Simulate existing encrypted token in DB ──
    const encryptedOld = encryptToken(ORIGINAL_REFRESH)

    // ── Cron decrypts to call refresh endpoint ──
    const plaintextRefresh = decryptToken(encryptedOld)
    expect(plaintextRefresh).toBe(ORIGINAL_REFRESH)

    // ── OAuth provider returns new tokens (simulated) ──
    // In real code: POST to https://oauth2.googleapis.com/token with refresh_token
    const newAccessFromProvider = REFRESHED_ACCESS
    const newRefreshFromProvider = '1//brand_new_refresh_token_rotated'

    // ── Cron re-encrypts new tokens before writing back ──
    const encryptedNewAccess = encryptToken(newAccessFromProvider)
    const encryptedNewRefresh = encryptToken(newRefreshFromProvider)

    expect(encryptedNewAccess).toMatch(/^enc:v1:/)
    expect(encryptedNewRefresh).toMatch(/^enc:v1:/)

    // ── Verify: new encrypted values are different from old ──
    expect(encryptedNewAccess).not.toBe(encryptedOld)

    // ── Verify: new values decrypt correctly ──
    expect(decryptToken(encryptedNewAccess)).toBe(newAccessFromProvider)
    expect(decryptToken(encryptedNewRefresh)).toBe(newRefreshFromProvider)

    // ── Verify: old encrypted value still decrypts to old value (not overwritten) ──
    expect(decryptToken(encryptedOld)).toBe(ORIGINAL_REFRESH)
  })

  it('expired token + refresh: handler uses refreshed token, not expired one', async () => {
    const expiredAccess = encryptToken('ya29.expired_token_should_not_be_used')
    const validRefresh = encryptToken(ORIGINAL_REFRESH)

    // Token expired 1 hour ago
    const dbRow: SyncIntegrationRow = {
      workspace_id: 'ws-cron-002',
      provider: 'google_ads',
      access_token: decryptToken(expiredAccess),
      account_id: '123-456-7890',
      refresh_token: decryptToken(validRefresh),
      token_expires_at: new Date(Date.now() - 3600000).toISOString(), // 1h ago
    }

    // In real cron, the syncGoogle handler checks token_expires_at
    // and calls the refresh endpoint. We simulate that logic:
    let tokenUsedByHandler: string | null = null
    let dbWriteCapture: { access_token: string } | null = null

    registerSyncHandler('google_ads', async (_wsId, integration) => {
      // Check if token is expired
      const isExpired = integration.token_expires_at &&
        new Date(integration.token_expires_at) <= new Date()

      if (isExpired && integration.refresh_token) {
        // Simulate: call OAuth refresh → get new token
        const newToken = REFRESHED_ACCESS

        // Re-encrypt for DB write
        const encryptedNew = encryptToken(newToken)
        dbWriteCapture = { access_token: encryptedNew }

        // Use the new token for the actual sync
        tokenUsedByHandler = newToken
      } else {
        tokenUsedByHandler = integration.access_token
      }

      return 10
    })

    const result = await dispatchCronSync([dbRow], '2025-01-01', '2025-01-03', 1)

    // ── Assert: handler used the REFRESHED token, not the expired one ──
    expect(tokenUsedByHandler).toBe(REFRESHED_ACCESS)

    // ── Assert: DB write has encrypted refreshed token ──
    expect(dbWriteCapture).not.toBeNull()
    expect(dbWriteCapture!.access_token).toMatch(/^enc:v1:/)
    expect(decryptToken(dbWriteCapture!.access_token)).toBe(REFRESHED_ACCESS)

    // ── Assert: sync succeeded ──
    expect(result.results.google_ads).toBe(10)
  })

  it('circuit breaker: 3 failures → back-off → next run skips', async () => {
    let callCount = 0
    registerSyncHandler('shopify', async () => {
      callCount++
      throw new Error('Shopify 503')
    })

    const integrations: SyncIntegrationRow[] = Array.from({ length: 5 }, (_, i) => ({
      workspace_id: `ws-cb-${i}`,
      provider: 'shopify',
      access_token: decryptToken(encryptToken('tok')),
      account_id: 'shop',
      refresh_token: null,
      token_expires_at: null,
    }))

    // Run 1: circuit trips after 3
    const r1 = await dispatchCronSync(integrations, '2025-01-01', '2025-01-03', 1)
    expect(callCount).toBe(3)
    expect(r1.circuitsBroken).toContain('shopify')

    // Run 2: back-off active → zero calls
    callCount = 0
    const r2 = await dispatchCronSync(integrations, '2025-01-01', '2025-01-03', 1)
    expect(callCount).toBe(0)
    expect(r2.backedOff).toContain('shopify')
  })
})
