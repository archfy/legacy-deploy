import { describe, it, expect, vi } from 'vitest'
import {
  logIntegration, logSyncOk, logSyncError, logCircuitOpen,
  logBackoff, logConfigError,
} from '@/lib/integrations/observability'

describe('Observability — logIntegration', () => {
  it('returns a structured entry with all fields', () => {
    const entry = logIntegration('sync_ok', {
      provider: 'meta_ads',
      workspace_id: 'ws-1',
      message: 'Synced 42 rows',
      data: { synced: 42 },
    })

    expect(entry.ts).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(entry.level).toBe('info')
    expect(entry.event).toBe('sync_ok')
    expect(entry.provider).toBe('meta_ads')
    expect(entry.workspace_id).toBe('ws-1')
    expect(entry.message).toBe('Synced 42 rows')
    expect(entry.data).toEqual({ synced: 42 })
  })

  it('omits optional fields when not provided', () => {
    const entry = logIntegration('test_event')
    expect(entry.provider).toBeUndefined()
    expect(entry.workspace_id).toBeUndefined()
    expect(entry.code).toBeUndefined()
    expect(entry.data).toBeUndefined()
  })
})

describe('Observability — level inference', () => {
  it('INT-CONFIG-* → fatal', () => {
    const entry = logIntegration('config_error', { code: 'INT-CONFIG-001' })
    expect(entry.level).toBe('fatal')
  })

  it('INT-CRYPTO-* → fatal', () => {
    const entry = logIntegration('crypto_error', { code: 'INT-CRYPTO-001' })
    expect(entry.level).toBe('fatal')
  })

  it('INT-AUTH-* → error', () => {
    const entry = logIntegration('auth_error', { code: 'INT-AUTH-001' })
    expect(entry.level).toBe('error')
  })

  it('INT-PROVIDER-* → error', () => {
    const entry = logIntegration('provider_error', { code: 'INT-PROVIDER-002' })
    expect(entry.level).toBe('error')
  })

  it('INT-DEDUP-* → warn', () => {
    const entry = logIntegration('dedup_issue', { code: 'INT-DEDUP-001' })
    expect(entry.level).toBe('warn')
  })

  it('circuit_open event → error', () => {
    const entry = logIntegration('circuit_open')
    expect(entry.level).toBe('error')
  })

  it('sync_error_transient event → warn', () => {
    const entry = logIntegration('sync_error_transient')
    expect(entry.level).toBe('warn')
  })

  it('token_expired event → warn', () => {
    const entry = logIntegration('token_expired')
    expect(entry.level).toBe('warn')
  })

  it('sync_ok event → info', () => {
    const entry = logIntegration('sync_ok')
    expect(entry.level).toBe('info')
  })

  it('explicit level overrides inference', () => {
    const entry = logIntegration('sync_ok', { level: 'error' })
    expect(entry.level).toBe('error')
  })
})

describe('Observability — pre-built helpers', () => {
  it('logSyncOk returns info with synced count', () => {
    const entry = logSyncOk('shopify', 'ws-1', 42)
    expect(entry.level).toBe('info')
    expect(entry.event).toBe('sync_ok')
    expect(entry.provider).toBe('shopify')
    expect(entry.data?.synced).toBe(42)
  })

  it('logSyncError for transient → warn', () => {
    const entry = logSyncError('meta_ads', 'ws-1', 'sync_error_transient', 'HTTP 503')
    expect(entry.level).toBe('warn')
    expect(entry.event).toBe('sync_error_transient')
  })

  it('logSyncError for permanent → error', () => {
    const entry = logSyncError('google_ads', 'ws-1', 'sync_error_permanent', 'Bad config')
    expect(entry.level).toBe('error')
    expect(entry.event).toBe('sync_error_permanent')
  })

  it('logSyncError for token_expired → warn', () => {
    const entry = logSyncError('yampi', 'ws-1', 'token_expired', '401', 'INT-AUTH-001')
    expect(entry.level).toBe('warn')
    expect(entry.code).toBe('INT-AUTH-001')
  })

  it('logCircuitOpen → error with failures count', () => {
    const entry = logCircuitOpen('meta_ads', 3, 'HTTP 503')
    expect(entry.level).toBe('error')
    expect(entry.event).toBe('circuit_open')
    expect(entry.data?.failures).toBe(3)
  })

  it('logBackoff → warn with minutes', () => {
    const entry = logBackoff('shopify', 30, 1)
    expect(entry.level).toBe('warn')
    expect(entry.event).toBe('backoff_active')
    expect(entry.data?.minutes).toBe(30)
  })

  it('logConfigError → fatal with code', () => {
    const entry = logConfigError('INT-CONFIG-001', 'meta_ads', 'TOKEN_ENCRYPTION_KEY missing')
    expect(entry.level).toBe('fatal')
    expect(entry.code).toBe('INT-CONFIG-001')
    expect(entry.event).toBe('config_error')
  })
})

describe('Observability — JSON output in production', () => {
  it('emits valid JSON in production mode', () => {
    const origEnv = process.env.NODE_ENV
    ;(process.env as Record<string, string>).NODE_ENV = 'production'

    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    logIntegration('sync_ok', { provider: 'shopify', message: 'test' })

    expect(spy).toHaveBeenCalledOnce()
    const output = spy.mock.calls[0][0] as string
    const parsed = JSON.parse(output)
    expect(parsed.event).toBe('sync_ok')
    expect(parsed.provider).toBe('shopify')
    expect(parsed.ts).toBeDefined()

    spy.mockRestore()
    ;(process.env as Record<string, string>).NODE_ENV = origEnv
  })
})
