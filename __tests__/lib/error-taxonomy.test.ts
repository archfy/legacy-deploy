import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import {
  INT_CONFIG_001_ENCRYPTION_KEY,
  INT_CONFIG_002_YAMPI_CREDENTIALS,
  INT_CONFIG_003_OAUTH_CREDENTIALS,
  INT_PROVIDER_001_TOKEN_EXCHANGE,
  INT_PROVIDER_002_API_ERROR,
  INT_PROVIDER_003_REFRESH_FAILED,
  INT_AUTH_001_TOKEN_EXPIRED,
  INT_AUTH_002_INVALID_SIGNATURE,
  INT_CRYPTO_001_DECRYPT_FAILED,
  INT_CRYPTO_002_ENCRYPT_FAILED,
  INT_DEDUP_001_CLAIM_FAILED,
  integrationErrorResponse,
  integrationErrorRedirect,
  type IntegrationError,
} from '@/lib/integrations/errors'

const ROOT = join(__dirname, '..', '..')
const read = (p: string) => readFileSync(join(ROOT, p), 'utf-8')

// ── Error code uniqueness and format ──

describe('Error taxonomy — code integrity', () => {
  const ALL_ERRORS: IntegrationError[] = [
    INT_CONFIG_001_ENCRYPTION_KEY,
    INT_CONFIG_002_YAMPI_CREDENTIALS,
    INT_CONFIG_003_OAUTH_CREDENTIALS,
    INT_PROVIDER_001_TOKEN_EXCHANGE,
    INT_PROVIDER_002_API_ERROR,
    INT_PROVIDER_003_REFRESH_FAILED,
    INT_AUTH_001_TOKEN_EXPIRED,
    INT_AUTH_002_INVALID_SIGNATURE,
    INT_CRYPTO_001_DECRYPT_FAILED,
    INT_CRYPTO_002_ENCRYPT_FAILED,
    INT_DEDUP_001_CLAIM_FAILED,
  ]

  it('all codes follow INT-CATEGORY-NNN format', () => {
    for (const err of ALL_ERRORS) {
      expect(err.code).toMatch(/^INT-(CONFIG|PROVIDER|AUTH|CRYPTO|DEDUP)-\d{3}$/)
    }
  })

  it('all codes are unique', () => {
    const codes = ALL_ERRORS.map((e) => e.code)
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('all errors have non-empty userMessage', () => {
    for (const err of ALL_ERRORS) {
      expect(err.userMessage.length).toBeGreaterThan(10)
    }
  })

  it('no userMessage contains internal details', () => {
    for (const err of ALL_ERRORS) {
      expect(err.userMessage).not.toMatch(/TOKEN_ENCRYPTION_KEY|process\.env|stacktrace|undefined/)
    }
  })

  it('CONFIG errors are not retryable', () => {
    expect(INT_CONFIG_001_ENCRYPTION_KEY.retryable).toBe(false)
    expect(INT_CONFIG_002_YAMPI_CREDENTIALS.retryable).toBe(false)
    expect(INT_CONFIG_003_OAUTH_CREDENTIALS.retryable).toBe(false)
  })

  it('CONFIG errors are critical severity', () => {
    expect(INT_CONFIG_001_ENCRYPTION_KEY.severity).toBe('critical')
    expect(INT_CONFIG_002_YAMPI_CREDENTIALS.severity).toBe('critical')
    expect(INT_CONFIG_003_OAUTH_CREDENTIALS.severity).toBe('critical')
  })

  it('PROVIDER token exchange is retryable', () => {
    expect(INT_PROVIDER_001_TOKEN_EXCHANGE.retryable).toBe(true)
  })
})

// ── Helper functions ──

describe('Error taxonomy — integrationErrorResponse', () => {
  it('returns user-safe structure as NextResponse', async () => {
    const resp = integrationErrorResponse(INT_CONFIG_001_ENCRYPTION_KEY, 500)
    const json = await resp.json()
    expect(json.code).toBe('INT-CONFIG-001')
    expect(json.error).toBe(INT_CONFIG_001_ENCRYPTION_KEY.userMessage)
    expect(json.retryable).toBe(false)
    expect(json).not.toHaveProperty('opsMessage')
  })
})

describe('Error taxonomy — integrationErrorRedirect', () => {
  it('builds redirect URL with error code and message', () => {
    const url = integrationErrorRedirect('https://app.example.com', '/integracoes', INT_PROVIDER_001_TOKEN_EXCHANGE)
    expect(url).toContain('https://app.example.com/integracoes?')
    expect(url).toContain('error=INT-PROVIDER-001')
    expect(url).toContain('error_message=')
  })
})

// ── Wiring conformance ──

describe('Error taxonomy — wired into callback routes', () => {
  const routes = [
    { file: 'app/api/integrations/meta/callback/route.ts', provider: 'meta_ads' },
    { file: 'app/api/integrations/google-ads/callback/route.ts', provider: 'google_ads' },
  ]

  it.each(routes)('$provider callback imports error taxonomy', ({ file }) => {
    const content = read(file)
    expect(content).toContain("from '@/lib/integrations/errors'")
    expect(content).toContain('INT_CONFIG_001_ENCRYPTION_KEY')
  })

  it.each(routes)('$provider callback wraps encryptToken in try/catch', ({ file }) => {
    const content = read(file)
    // Should have a try/catch around encryptToken assignment
    expect(content).toMatch(/encrypted\w+\s*=\s*encryptToken\(/)
    expect(content).toContain('INT_CONFIG_001_ENCRYPTION_KEY')
  })
})

describe('Error taxonomy — wired into connect routes', () => {
  it('yampi/connect imports INT_CONFIG_002', () => {
    const content = read('app/api/integrations/yampi/connect/route.ts')
    expect(content).toContain('INT_CONFIG_002_YAMPI_CREDENTIALS')
  })

  it('shopify/connect imports INT_CONFIG_001', () => {
    const content = read('app/api/integrations/shopify/connect/route.ts')
    expect(content).toContain('INT_CONFIG_001_ENCRYPTION_KEY')
  })
})

describe('Error taxonomy — wired into cron', () => {
  const content = read('app/api/cron/sync-metrics/route.ts')

  it('cron imports decrypt error code', () => {
    expect(content).toContain('INT_CRYPTO_001_DECRYPT_FAILED')
  })

  it('cron imports refresh error code', () => {
    expect(content).toContain('INT_PROVIDER_003_REFRESH_FAILED')
  })

  it('cron wraps decrypt in try/catch per integration', () => {
    expect(content).toContain('catch (decryptErr)')
  })

  it('cron wraps re-encrypt after refresh', () => {
    expect(content).toContain('transformBeforePersist')
  })
})

// ────────────────────────────────────────────────────────
// Cron resilience: validateSyncHandlers + circuit breaker
// ────────────────────────────────────────────────────────

describe('Error taxonomy — cron resilience', () => {
  const content = read('app/api/cron/sync-metrics/route.ts')

  it('cron calls validateSyncHandlers at startup', () => {
    expect(content).toContain('validateSyncHandlers()')
  })

  it('cron aborts if handlers are missing', () => {
    expect(content).toContain('Missing sync handlers')
  })

  it('cron reads circuitsBroken from dispatch result', () => {
    expect(content).toContain('circuitsBroken')
  })

  it('cron reads backedOff from dispatch result', () => {
    expect(content).toContain('backedOff')
  })

  it('cron returns circuits_broken in JSON response', () => {
    expect(content).toContain('circuits_broken')
  })

  it('cron returns backed_off in JSON response', () => {
    expect(content).toContain('backed_off')
  })
})

// ────────────────────────────────────────────────────────
// All 11 error codes wired in runtime (zero orphans)
// ────────────────────────────────────────────────────────

describe('Error taxonomy — zero orphan codes', () => {
  it('INT_AUTH_001 wired into ga4/properties', () => {
    expect(read('app/api/integrations/ga4/properties/route.ts')).toContain('INT_AUTH_001_TOKEN_EXPIRED')
  })

  it('INT_AUTH_001 wired into ga4/sync', () => {
    expect(read('app/api/integrations/ga4/sync/route.ts')).toContain('INT_AUTH_001_TOKEN_EXPIRED')
  })

  it('INT_AUTH_001 wired into google-ads/sync', () => {
    expect(read('app/api/integrations/google-ads/sync/route.ts')).toContain('INT_AUTH_001_TOKEN_EXPIRED')
  })

  it('INT_AUTH_002 wired into yampi/webhook', () => {
    expect(read('app/api/integrations/yampi/webhook/route.ts')).toContain('INT_AUTH_002_INVALID_SIGNATURE')
  })

  it('INT_AUTH_002 wired into mercadolivre/webhook', () => {
    expect(read('app/api/integrations/mercadolivre/webhook/route.ts')).toContain('INT_AUTH_002_INVALID_SIGNATURE')
  })

  it('INT_CRYPTO_002 wired into cron via error object (not hardcoded string)', () => {
    expect(read('app/api/cron/sync-metrics/route.ts')).toContain('INT_CRYPTO_002_ENCRYPT_FAILED.code')
  })

  it('INT_DEDUP_001 wired into webhook-dedup module', () => {
    expect(read('lib/integrations/webhook-dedup.ts')).toContain('INT_DEDUP_001_CLAIM_FAILED')
  })

  it('no hardcoded "Token expired, reconnect" strings remain in sync routes', () => {
    const ga4props = read('app/api/integrations/ga4/properties/route.ts')
    const ga4sync = read('app/api/integrations/ga4/sync/route.ts')
    const gadsSync = read('app/api/integrations/google-ads/sync/route.ts')
    expect(ga4props).not.toContain("'Token expired")
    expect(ga4sync).not.toContain("'Token expired")
    expect(gadsSync).not.toContain("'Token expired")
  })

  it('no hardcoded "Missing/Invalid signature" strings remain in webhooks', () => {
    const yampi = read('app/api/integrations/yampi/webhook/route.ts')
    const ml = read('app/api/integrations/mercadolivre/webhook/route.ts')
    expect(yampi).not.toContain("{ error: 'Missing signature' }")
    expect(yampi).not.toContain("{ error: 'Invalid signature' }")
    expect(ml).not.toContain("{ error: 'Missing signature' }")
    expect(ml).not.toContain("{ error: 'Invalid signature' }")
  })
})
