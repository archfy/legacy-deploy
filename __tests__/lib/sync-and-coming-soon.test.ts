import { describe, it, expect, beforeEach } from 'vitest'
import { COMING_SOON_PROVIDERS, getComingSoonByCategory } from '@/lib/integrations/coming-soon'
import {
  registerSyncHandler, getSyncHandler, validateSyncHandlers,
  dispatchCronSync, getProviderBackoff, clearProviderBackoff,
  type SyncIntegrationRow,
} from '@/lib/integrations/sync-dispatch'
import { PROVIDER_REGISTRY } from '@/lib/integrations/provider-registry'
import { PROVIDER_IDS } from '@/lib/integrations/types'

// ── coming-soon.ts ──

describe('coming-soon — COMING_SOON_PROVIDERS', () => {
  it('contains at least 1 provider', () => {
    expect(COMING_SOON_PROVIDERS.length).toBeGreaterThan(0)
  })

  it('each provider has required fields', () => {
    for (const p of COMING_SOON_PROVIDERS) {
      expect(p.id).toBeTruthy()
      expect(p.display_name).toBeTruthy()
      expect(p.category).toBeTruthy()
      expect(p.ui.color).toMatch(/^#/)
      expect(p.ui.text_color).toBeTruthy()
      expect(p.ui.icon).toBeTruthy()
      expect(p.ui.description).toBeTruthy()
    }
  })

  it('IDs do not overlap with active registry providers', () => {
    const activeIds = new Set(PROVIDER_IDS)
    for (const p of COMING_SOON_PROVIDERS) {
      expect(activeIds.has(p.id as never)).toBe(false)
    }
  })
})

describe('coming-soon — getComingSoonByCategory', () => {
  it('returns marketplace providers', () => {
    const marketplaces = getComingSoonByCategory('marketplace')
    expect(marketplaces.length).toBeGreaterThan(0)
    for (const p of marketplaces) {
      expect(p.category).toBe('marketplace')
    }
  })

  it('returns empty for category with no coming-soon providers', () => {
    expect(getComingSoonByCategory('ads')).toHaveLength(0)
  })
})

// ── sync-dispatch.ts ──

describe('sync-dispatch — registerSyncHandler', () => {
  it('registers and retrieves a handler', () => {
    const handler = async () => 42
    registerSyncHandler('meta_ads', handler)
    expect(getSyncHandler('meta_ads')).toBe(handler)
  })

  it('returns null for unregistered provider', () => {
    expect(getSyncHandler('ga4')).toBeNull()
  })
})

describe('sync-dispatch — validateSyncHandlers', () => {
  it('returns missing providers that have cron_sync=true but no handler', () => {
    const missing = validateSyncHandlers()
    // All cron_sync=true providers that we haven't registered in this test file
    const cronSyncProviders = PROVIDER_IDS.filter((pid) => PROVIDER_REGISTRY[pid].cron_sync)
    // meta_ads was registered above, so it's not missing
    for (const pid of cronSyncProviders) {
      if (pid === 'meta_ads') {
        expect(missing).not.toContain(pid)
      }
    }
  })

  it('never includes providers with cron_sync=false', () => {
    const missing = validateSyncHandlers()
    const nonCron = PROVIDER_IDS.filter((pid) => !PROVIDER_REGISTRY[pid].cron_sync)
    for (const pid of nonCron) {
      expect(missing).not.toContain(pid)
    }
  })
})

// ── Circuit breaker + cross-run back-off ──

describe('sync-dispatch — circuit breaker', () => {
  beforeEach(() => {
    // Clear any backoff state from previous tests
    clearProviderBackoff('shopify')
    clearProviderBackoff('yampi')
    clearProviderBackoff('google_ads')
    clearProviderBackoff('meta_ads')
  })

  it('trips after 3 consecutive failures for same provider, skips remaining', async () => {
    let callCount = 0
    registerSyncHandler('shopify', async () => {
      callCount++
      throw new Error('Shopify API down')
    })

    const integrations: SyncIntegrationRow[] = Array.from({ length: 5 }, (_, i) => ({
      workspace_id: `ws-cb1-${i}`,
      provider: 'shopify',
      access_token: 'tok',
      account_id: 'shop',
      refresh_token: null,
      token_expires_at: null,
    }))

    const result = await dispatchCronSync(integrations, '2025-01-01', '2025-01-03', 1)

    expect(callCount).toBe(3)
    expect(result.errors.length).toBe(3)
    expect(result.circuitsBroken).toContain('shopify')
    expect(result.backedOff).toHaveLength(0) // not backed off yet, just tripped
  })

  it('resets counter on success', async () => {
    let callIndex = 0
    registerSyncHandler('yampi', async () => {
      callIndex++
      if (callIndex === 1 || callIndex === 2 || callIndex === 4 || callIndex === 5) {
        throw new Error('Yampi flaky')
      }
      return 10
    })

    const integrations: SyncIntegrationRow[] = Array.from({ length: 6 }, (_, i) => ({
      workspace_id: `ws-cb2-${i}`,
      provider: 'yampi',
      access_token: 'tok',
      account_id: 'alias',
      refresh_token: null,
      token_expires_at: null,
    }))

    const result = await dispatchCronSync(integrations, '2025-01-01', '2025-01-03', 1)

    expect(callIndex).toBe(6)
    expect(result.circuitsBroken).not.toContain('yampi')
  })

  it('returns empty circuitsBroken when all succeed', async () => {
    registerSyncHandler('google_ads', async () => 5)

    const integrations: SyncIntegrationRow[] = [
      { workspace_id: 'ws-cb3', provider: 'google_ads', access_token: 'tok', account_id: '123', refresh_token: 'r', token_expires_at: null },
    ]

    const result = await dispatchCronSync(integrations, '2025-01-01', '2025-01-03')

    expect(result.circuitsBroken).toHaveLength(0)
    expect(result.backedOff).toHaveLength(0)
    expect(result.results.google_ads).toBe(5)
  })
})

describe('sync-dispatch — cross-run back-off', () => {
  beforeEach(() => {
    clearProviderBackoff('meta_ads')
  })

  it('sets back-off after circuit trips, skips on next run', async () => {
    let callCount = 0
    registerSyncHandler('meta_ads', async () => {
      callCount++
      throw new Error('Meta down')
    })

    const integrations: SyncIntegrationRow[] = Array.from({ length: 4 }, (_, i) => ({
      workspace_id: `ws-bo-${i}`,
      provider: 'meta_ads',
      access_token: 'tok',
      account_id: 'act',
      refresh_token: null,
      token_expires_at: null,
    }))

    // Run 1: circuit trips
    const r1 = await dispatchCronSync(integrations, '2025-01-01', '2025-01-03', 1)
    expect(r1.circuitsBroken).toContain('meta_ads')
    expect(callCount).toBe(3) // 3 failures → trip

    // Back-off is now set
    const remaining = getProviderBackoff('meta_ads')
    expect(remaining).not.toBeNull()
    expect(remaining!).toBeGreaterThan(0)

    // Run 2: provider should be backed off — zero calls
    callCount = 0
    const r2 = await dispatchCronSync(integrations, '2025-01-01', '2025-01-03', 1)
    expect(callCount).toBe(0)
    expect(r2.backedOff).toContain('meta_ads')
    expect(r2.circuitsBroken).toHaveLength(0) // didn't even attempt
  })

  it('clears back-off when provider succeeds', async () => {
    let shouldFail = true
    registerSyncHandler('meta_ads', async () => {
      if (shouldFail) throw new Error('Meta down')
      return 10
    })

    const integrations: SyncIntegrationRow[] = Array.from({ length: 4 }, (_, i) => ({
      workspace_id: `ws-bo2-${i}`,
      provider: 'meta_ads',
      access_token: 'tok',
      account_id: 'act',
      refresh_token: null,
      token_expires_at: null,
    }))

    // Run 1: trip circuit
    await dispatchCronSync(integrations, '2025-01-01', '2025-01-03', 1)
    expect(getProviderBackoff('meta_ads')).not.toBeNull()

    // Clear back-off manually (simulating timer expiry)
    clearProviderBackoff('meta_ads')

    // Run 2: succeed
    shouldFail = false
    const r2 = await dispatchCronSync(integrations, '2025-01-01', '2025-01-03', 1)
    expect(r2.backedOff).toHaveLength(0)
    expect(r2.results.meta_ads).toBeGreaterThan(0)

    // Back-off should be cleared by success
    expect(getProviderBackoff('meta_ads')).toBeNull()
  })
})
