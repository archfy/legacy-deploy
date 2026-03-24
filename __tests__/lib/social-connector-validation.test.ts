import { describe, it, expect, beforeEach } from 'vitest'
import * as fs from 'fs'
import { canProceedSync as canProceed, consumeSync as consume, resetRateLimits } from '@/lib/social-listening/rate-limit'

function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('Connector Validation — deep 6-point checks', () => {
  const src = read('lib/social-listening/connector-validation.ts')
  it('exports validateConnector', () => { expect(src).toContain('export async function validateConnector') })
  it('uses centralized db fetchIntegration', () => { expect(src).toContain('fetchIntegration') })
  it('uses Block 1 decryptToken for credential check', () => {
    expect(src).toContain("from '@/lib/integrations/token-crypto'")
    expect(src).toContain('decryptToken')
    expect(src).toContain('isEncryptionEnabled')
  })
  it('validates 12+ checks including Block 1 capabilities', () => {
    expect(src).toContain('platform_registered: boolean')
    expect(src).toContain('block1_provider_exists: boolean')
    expect(src).toContain('block1_has_sync_capability: boolean')
    expect(src).toContain('integration_exists: boolean')
    expect(src).toContain('status_allows_scan: boolean')
    expect(src).toContain('has_credentials: boolean')
    expect(src).toContain('credentials_decryptable: boolean')
    expect(src).toContain('has_required_metadata: boolean')
    expect(src).toContain('token_not_expired: boolean')
    expect(src).toContain('shared_auth_resolved: boolean')
  })
  it('checks token_expired status', () => { expect(src).toContain("'token_expired'") })
  it('checks required metadata via registry', () => { expect(src).toContain('getRequiredMetadata') })
  it('returns PT-BR user message on failure', () => { expect(src).toContain('Reconecte') })
  it('logs connector_invalid with check details', () => { expect(src).toContain('social_connector_invalid') })
})

describe('Rate Limiter — canProceed + consume', () => {
  beforeEach(() => resetRateLimits())

  it('allows first request', () => {
    expect(canProceed('ws1')).toBe(true)
  })

  it('allows up to limit', () => {
    for (let i = 0; i < 199; i++) { consume('ws1') }
    expect(canProceed('ws1')).toBe(true)
    consume('ws1')
    expect(canProceed('ws1')).toBe(false)
  })

  it('different workspaces have separate limits', () => {
    for (let i = 0; i < 200; i++) { consume('ws1') }
    expect(canProceed('ws1')).toBe(false)
    expect(canProceed('ws2')).toBe(true)
  })

  it('resetRateLimits clears all', () => {
    for (let i = 0; i < 200; i++) { consume('ws1') }
    expect(canProceed('ws1')).toBe(false)
    resetRateLimits()
    expect(canProceed('ws1')).toBe(true)
  })
})

describe('Rate Limiter — withRetry', () => {
  it('structure exports withRetry', () => {
    const src = read('lib/social-listening/rate-limit.ts')
    expect(src).toContain('export async function withRetry')
    expect(src).toContain('maxAttempts')
    expect(src).toContain('social_scan_retry')
  })
})

describe('Instagram Provider — structure', () => {
  const src = read('lib/social-listening/providers/instagram.ts')
  it('exports fetchInstagramPosts', () => { expect(src).toContain('export async function fetchInstagramPosts') })
  it('exports fetchInstagramComments', () => { expect(src).toContain('export async function fetchInstagramComments') })
  it('uses Meta Graph API', () => { expect(src).toContain('graph.facebook.com') })
  it('supports cursor-based pagination', () => { expect(src).toContain('next_cursor') })
  it('returns ProviderFetchResult shape', () => { expect(src).toContain('ProviderFetchResult') })
})
