/* eslint-disable @typescript-eslint/no-unused-vars */
// ═══════════════════════════════════════════════════════════════════════
// __tests__/integration/failure-policy.test.ts
// ═══════════════════════════════════════════════════════════════════════
// Proves per-provider failure policy:
//   1. Transient error → sync_error_transient
//   2. Permanent error → sync_error_permanent
//   3. Token expired  → token_expired
//   4. Retry does not corrupt state
//   5. Circuit breaker opens when it should
//   6. Circuit breaker resets when it should
//   7. One broken provider does not take down the batch
//
// Uses real classifySyncError + dispatchCronSync.
// Mock: handler functions that throw categorized errors.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, beforeEach } from 'vitest'
import {
  registerSyncHandler, dispatchCronSync, classifySyncError,
  clearProviderBackoff,
  type SyncIntegrationRow, type StatusCallback,
} from '@/lib/integrations/sync-dispatch'

// ── Test helpers ──

const CRON_PROVIDERS = ['meta_ads', 'google_ads', 'shopify', 'yampi'] as const

function makeIntegration(provider: string, wsId = 'ws-fp-001'): SyncIntegrationRow {
  return {
    workspace_id: wsId,
    provider,
    access_token: `tok_${provider}`,
    account_id: `acct_${provider}`,
    refresh_token: `ref_${provider}`,
    token_expires_at: new Date(Date.now() + 3600000).toISOString(),
  }
}

function collectStatuses() {
  const updates: { wsId: string; provider: string; status: string }[] = []
  const callback: StatusCallback = async (wsId, provider, status) => {
    updates.push({ wsId, provider, status })
  }
  return { updates, callback }
}

// ── 1. Error classification ──

describe('Failure policy — classifySyncError', () => {
  describe('transient errors → sync_error_transient', () => {
    const transientMessages = [
      'HTTP 429 Too Many Requests',
      'Rate limit exceeded',
      'HTTP 503 Service Unavailable',
      'HTTP 502 Bad Gateway',
      'HTTP 504 Gateway Timeout',
      'Request timed out after 30s',
      'ETIMEDOUT: connection timed out',
      'ECONNRESET: socket hang up',
      'ECONNREFUSED: connection refused',
      'fetch failed: network error',
      'Service temporarily unavailable',
      'Server overloaded, retry later',
    ]

    it.each(transientMessages)('"%s" → sync_error_transient', (msg) => {
      expect(classifySyncError(new Error(msg))).toBe('sync_error_transient')
    })
  })

  describe('token/auth errors → token_expired', () => {
    const tokenMessages = [
      'Token expired, please reconnect',
      'HTTP 401 Unauthorized',
      'Invalid token: access revoked',
      'Token revoked by user',
      'Access denied: invalid credentials',
      '[INT-PROVIDER-003] Token refresh failed',
      '[INT-AUTH-001] Token expired',
      'Refresh token failed: invalid_grant',
      'No refresh_token available',
    ]

    it.each(tokenMessages)('"%s" → token_expired', (msg) => {
      expect(classifySyncError(new Error(msg))).toBe('token_expired')
    })
  })

  describe('permanent errors → sync_error_permanent', () => {
    const permanentMessages = [
      'Missing account_id for provider',
      'Invalid campaign structure',
      'Provider API returned 400: malformed request',
      'Configuration error: missing field X',
      'Unknown error occurred',
    ]

    it.each(permanentMessages)('"%s" → sync_error_permanent', (msg) => {
      expect(classifySyncError(new Error(msg))).toBe('sync_error_permanent')
    })
  })

  it('non-Error values are classified correctly', () => {
    expect(classifySyncError('HTTP 503')).toBe('sync_error_transient')
    expect(classifySyncError('Token expired')).toBe('token_expired')
    expect(classifySyncError('Something broke')).toBe('sync_error_permanent')
    expect(classifySyncError(null)).toBe('sync_error_permanent')
    expect(classifySyncError(42)).toBe('sync_error_permanent')
  })
})

// ── 2-7. Per-provider failure policy via dispatchCronSync ──

describe('Failure policy — dispatch writes correct status per provider', () => {
  beforeEach(() => {
    for (const p of CRON_PROVIDERS) clearProviderBackoff(p)
  })

  // ── 2. Transient error → sync_error_transient ──

  for (const provider of CRON_PROVIDERS) {
    it(`${provider}: transient error → sync_error_transient in statusUpdates`, async () => {
      registerSyncHandler(provider, async () => {
        throw new Error('HTTP 503 Service Unavailable')
      })

      const { updates, callback } = collectStatuses()
      const result = await dispatchCronSync(
        [makeIntegration(provider, `ws-trans-${provider}`)],
        '2025-01-01', '2025-01-03', 1, callback,
      )

      expect(result.errors.length).toBeGreaterThan(0)
      expect(updates).toContainEqual({
        wsId: `ws-trans-${provider}`,
        provider,
        status: 'sync_error_transient',
      })
    })
  }

  // ── 3. Permanent error → sync_error_permanent ──

  for (const provider of CRON_PROVIDERS) {
    it(`${provider}: permanent error → sync_error_permanent in statusUpdates`, async () => {
      registerSyncHandler(provider, async () => {
        throw new Error('Missing account_id for provider')
      })

      const { updates, callback } = collectStatuses()
      const result = await dispatchCronSync(
        [makeIntegration(provider, `ws-perm-${provider}`)],
        '2025-01-01', '2025-01-03', 1, callback,
      )

      expect(result.errors.length).toBeGreaterThan(0)
      expect(updates).toContainEqual({
        wsId: `ws-perm-${provider}`,
        provider,
        status: 'sync_error_permanent',
      })
    })
  }

  // ── 4. Token expired → token_expired ──

  for (const provider of CRON_PROVIDERS) {
    it(`${provider}: token expired → token_expired in statusUpdates`, async () => {
      registerSyncHandler(provider, async () => {
        throw new Error('HTTP 401 Unauthorized: token expired')
      })

      const { updates, callback } = collectStatuses()
      const result = await dispatchCronSync(
        [makeIntegration(provider, `ws-tok-${provider}`)],
        '2025-01-01', '2025-01-03', 1, callback,
      )

      expect(updates).toContainEqual({
        wsId: `ws-tok-${provider}`,
        provider,
        status: 'token_expired',
      })
    })
  }

  // ── 5. Success → sync_ok ──

  for (const provider of CRON_PROVIDERS) {
    it(`${provider}: success → sync_ok in statusUpdates`, async () => {
      registerSyncHandler(provider, async () => 42)

      const { updates, callback } = collectStatuses()
      const result = await dispatchCronSync(
        [makeIntegration(provider, `ws-ok-${provider}`)],
        '2025-01-01', '2025-01-03', 1, callback,
      )

      expect(result.errors).toHaveLength(0)
      expect(updates).toContainEqual({
        wsId: `ws-ok-${provider}`,
        provider,
        status: 'sync_ok',
      })
    })
  }
})

// ── 6. Retry does not corrupt state ──

describe('Failure policy — retry does not corrupt state', () => {
  beforeEach(() => { for (const p of CRON_PROVIDERS) clearProviderBackoff(p) })

  it('transient → transient → success: final status is sync_ok', async () => {
    let call = 0
    registerSyncHandler('meta_ads', async () => {
      call++
      if (call <= 2) throw new Error('HTTP 503')
      return 10
    })

    const { updates, callback } = collectStatuses()

    // 3 integrations for same provider — first 2 fail, 3rd succeeds
    const ints = [
      makeIntegration('meta_ads', 'ws-r1'),
      makeIntegration('meta_ads', 'ws-r2'),
      makeIntegration('meta_ads', 'ws-r3'),
    ]

    await dispatchCronSync(ints, '2025-01-01', '2025-01-03', 1, callback)

    // ws-r1: transient, ws-r2: transient, ws-r3: sync_ok
    expect(updates.find(u => u.wsId === 'ws-r1')?.status).toBe('sync_error_transient')
    expect(updates.find(u => u.wsId === 'ws-r2')?.status).toBe('sync_error_transient')
    expect(updates.find(u => u.wsId === 'ws-r3')?.status).toBe('sync_ok')
  })
})

// ── 7. Circuit breaker per provider ──

describe('Failure policy — circuit breaker isolation', () => {
  beforeEach(() => { for (const p of CRON_PROVIDERS) clearProviderBackoff(p) })

  it('circuit opens after 3 failures, skips remaining for THAT provider only', async () => {
    let metaCalls = 0
    let shopifyCalls = 0

    registerSyncHandler('meta_ads', async () => {
      metaCalls++
      throw new Error('Meta API 503')
    })
    registerSyncHandler('shopify', async () => {
      shopifyCalls++
      return 5
    })

    const ints = [
      // 5 meta integrations — circuit should trip after 3
      ...Array.from({ length: 5 }, (_, i) => makeIntegration('meta_ads', `ws-cb-m${i}`)),
      // 3 shopify integrations — should all succeed
      ...Array.from({ length: 3 }, (_, i) => makeIntegration('shopify', `ws-cb-s${i}`)),
    ]

    const { updates, callback } = collectStatuses()
    const result = await dispatchCronSync(ints, '2025-01-01', '2025-01-03', 1, callback)

    // Meta: 3 called, 2 skipped
    expect(metaCalls).toBe(3)
    expect(result.circuitsBroken).toContain('meta_ads')

    // Shopify: ALL 3 called and succeeded
    expect(shopifyCalls).toBe(3)
    expect(result.circuitsBroken).not.toContain('shopify')
    expect(result.results.shopify).toBe(15) // 3 * 5

    // Status updates: 3 meta transient + 3 shopify sync_ok
    const metaStatuses = updates.filter(u => u.provider === 'meta_ads')
    const shopifyStatuses = updates.filter(u => u.provider === 'shopify')
    expect(metaStatuses).toHaveLength(3)
    expect(metaStatuses.every(u => u.status === 'sync_error_transient')).toBe(true)
    expect(shopifyStatuses).toHaveLength(3)
    expect(shopifyStatuses.every(u => u.status === 'sync_ok')).toBe(true)
  })

  it('circuit resets on success — does not stick across mixed results', async () => {
    let call = 0
    registerSyncHandler('yampi', async () => {
      call++
      // Fail twice, succeed, fail twice, succeed
      if (call === 1 || call === 2 || call === 4 || call === 5) throw new Error('Yampi 503')
      return 10
    })

    const ints = Array.from({ length: 6 }, (_, i) =>
      makeIntegration('yampi', `ws-reset-${i}`),
    )

    const { updates, callback } = collectStatuses()
    const result = await dispatchCronSync(ints, '2025-01-01', '2025-01-03', 1, callback)

    // All 6 should run — failures reset on success before hitting threshold
    expect(call).toBe(6)
    expect(result.circuitsBroken).not.toContain('yampi')

    // Verify mixed statuses
    const transient = updates.filter(u => u.status === 'sync_error_transient')
    const ok = updates.filter(u => u.status === 'sync_ok')
    expect(transient.length).toBe(4) // calls 1,2,4,5
    expect(ok.length).toBe(2)        // calls 3,6
  })
})

// ── 8. One broken provider does not take down the batch ──

describe('Failure policy — isolation across providers', () => {
  beforeEach(() => { for (const p of CRON_PROVIDERS) clearProviderBackoff(p) })

  it('4 providers: 1 permanently broken, 3 succeed — batch completes', async () => {
    registerSyncHandler('meta_ads', async () => { throw new Error('Meta config broken permanently') })
    registerSyncHandler('google_ads', async () => 20)
    registerSyncHandler('shopify', async () => 15)
    registerSyncHandler('yampi', async () => 30)

    const ints = [
      makeIntegration('meta_ads', 'ws-iso'),
      makeIntegration('google_ads', 'ws-iso'),
      makeIntegration('shopify', 'ws-iso'),
      makeIntegration('yampi', 'ws-iso'),
    ]

    const { updates, callback } = collectStatuses()
    const result = await dispatchCronSync(ints, '2025-01-01', '2025-01-03', 4, callback)

    // Meta failed, others succeeded
    expect(result.errors.length).toBe(1)
    expect(result.results.google_ads).toBe(20)
    expect(result.results.shopify).toBe(15)
    expect(result.results.yampi).toBe(30)

    // Status updates verify isolation
    expect(updates.find(u => u.provider === 'meta_ads')?.status).toBe('sync_error_permanent')
    expect(updates.find(u => u.provider === 'google_ads')?.status).toBe('sync_ok')
    expect(updates.find(u => u.provider === 'shopify')?.status).toBe('sync_ok')
    expect(updates.find(u => u.provider === 'yampi')?.status).toBe('sync_ok')
  })

  it('mixed error types across providers — each gets correct status', async () => {
    registerSyncHandler('meta_ads', async () => { throw new Error('HTTP 503 rate limit') })
    registerSyncHandler('google_ads', async () => { throw new Error('HTTP 401 Unauthorized') })
    registerSyncHandler('shopify', async () => { throw new Error('Missing account_id') })
    registerSyncHandler('yampi', async () => 100)

    const ints = [
      makeIntegration('meta_ads', 'ws-mix'),
      makeIntegration('google_ads', 'ws-mix'),
      makeIntegration('shopify', 'ws-mix'),
      makeIntegration('yampi', 'ws-mix'),
    ]

    const { updates, callback } = collectStatuses()
    await dispatchCronSync(ints, '2025-01-01', '2025-01-03', 4, callback)

    expect(updates.find(u => u.provider === 'meta_ads')?.status).toBe('sync_error_transient')
    expect(updates.find(u => u.provider === 'google_ads')?.status).toBe('token_expired')
    expect(updates.find(u => u.provider === 'shopify')?.status).toBe('sync_error_permanent')
    expect(updates.find(u => u.provider === 'yampi')?.status).toBe('sync_ok')
  })
})
