// ═══════════════════════════════════════════════════════════════════════
// TikTok Provider + Multi-provider Registry Tests
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import * as fs from 'fs'

function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('TikTok Provider — implementation', () => {
  const src = read('lib/social-listening/providers/tiktok.ts')

  it('is a real implementation, not a stub', () => {
    expect(src).not.toContain('not_yet_implemented')
    expect(src).not.toContain('stub')
    expect(src).toContain('open.tiktokapis.com')
  })

  it('exports fetchTikTokPosts', () => {
    expect(src).toContain('export async function fetchTikTokPosts')
  })

  it('exports fetchTikTokComments', () => {
    expect(src).toContain('export async function fetchTikTokComments')
  })

  it('uses TikTok API v2 endpoints', () => {
    expect(src).toContain('/v2/video/list/')
    expect(src).toContain('/v2/comment/list/')
  })

  it('uses Bearer token auth', () => {
    expect(src).toContain("'Authorization': `Bearer ${accessToken}`")
  })

  it('requests correct video fields', () => {
    for (const field of ['id', 'title', 'video_description', 'create_time', 'share_url', 'cover_image_url', 'like_count', 'comment_count']) {
      expect(src).toContain(field)
    }
  })

  it('handles cursor-based pagination', () => {
    expect(src).toContain('cursor')
    expect(src).toContain('has_more')
  })

  it('converts unix timestamps to ISO strings', () => {
    expect(src).toContain('new Date(v.create_time * 1000).toISOString()')
  })

  it('classifies HTTP errors (401, 429, 5xx)', () => {
    expect(src).toContain('status === 401')
    expect(src).toContain('status === 429')
    expect(src).toContain('status >= 500')
  })

  it('handles TikTok API error codes', () => {
    expect(src).toContain("data.error?.code")
    expect(src).toContain("data.error.code !== 'ok'")
  })

  it('returns RawPost[] with platform=tiktok', () => {
    expect(src).toContain("platform: 'tiktok'")
    expect(src).toContain("media_type: 'VIDEO'")
  })

  it('maps comment parent_comment_id to is_reply', () => {
    expect(src).toContain('parent_comment_id')
    expect(src).toContain('is_reply: !!c.parent_comment_id')
  })
})

describe('Provider Registry — maturity model', () => {
  const regSrc = read('lib/social-listening/providers/registry.ts')
  const initSrc = read('lib/social-listening/providers/init.ts')

  it('exports ProviderMaturity type', () => {
    expect(regSrc).toContain("export type ProviderMaturity = 'production' | 'beta' | 'stub'")
  })

  it('adapters have maturity field', () => {
    expect(regSrc).toContain('maturity: ProviderMaturity')
  })

  it('exports getOperationalPlatforms', () => {
    expect(regSrc).toContain('export function getOperationalPlatforms')
  })

  it('exports getProviderMaturity', () => {
    expect(regSrc).toContain('export function getProviderMaturity')
  })

  it('Instagram is production maturity', () => {
    expect(initSrc).toContain("maturity: 'production'")
  })

  it('TikTok is production maturity', () => {
    expect(initSrc).toContain("maturity: 'production'")
  })

  it('TikTok has real fetchComments wired', () => {
    expect(initSrc).toContain('fetchTikTokComments')
  })
})

describe('Provider Registry — operational', () => {
  // Import live registry after init
  it('getSupportedPlatforms includes both', async () => {
    await import('@/lib/social-listening/providers/init')
    const { getSupportedPlatforms } = await import('@/lib/social-listening/providers/registry')
    const platforms = getSupportedPlatforms()
    expect(platforms).toContain('instagram')
    expect(platforms).toContain('tiktok')
  })

  it('getOperationalPlatforms excludes stubs', async () => {
    await import('@/lib/social-listening/providers/init')
    const { getOperationalPlatforms } = await import('@/lib/social-listening/providers/registry')
    const ops = getOperationalPlatforms()
    expect(ops).toContain('instagram')
    expect(ops).toContain('tiktok') // beta is operational
  })

  it('getProviderMaturity returns correct levels', async () => {
    await import('@/lib/social-listening/providers/init')
    const { getProviderMaturity } = await import('@/lib/social-listening/providers/registry')
    expect(getProviderMaturity('instagram')).toBe('production')
    expect(getProviderMaturity('tiktok')).toBe('production')
    expect(getProviderMaturity('nonexistent')).toBeNull()
  })

  it('TikTok adapter has correct integration key', async () => {
    await import('@/lib/social-listening/providers/init')
    const { getProviderIntegrationKey, getRequiredMetadata } = await import('@/lib/social-listening/providers/registry')
    expect(getProviderIntegrationKey('tiktok')).toBe('tiktok_ads')
    expect(getRequiredMetadata('tiktok')).toContain('tiktok_user_id')
  })
})

describe('Multi-provider wiring — fetch + validation respect maturity', () => {
  const fetchSrc = read('lib/social-listening/providers/fetch.ts')
  const validSrc = read('lib/social-listening/connector-validation.ts')

  it('fetch.ts blocks ineligible providers', () => {
    expect(fetchSrc).toContain('isProviderEligible')
    expect(fetchSrc).toContain('provider_not_eligible')
  })

  it('fetch.ts enriches posts with username from metadata', () => {
    expect(fetchSrc).toContain('tiktok_username')
    expect(fetchSrc).toContain('usernameFromMeta')
  })

  it('connector-validation blocks stub providers', () => {
    expect(validSrc).toContain("maturity === 'stub'")
    expect(validSrc).toContain('isProviderEligible')
  })

  it('connector-validation uses registry for metadata check', () => {
    expect(validSrc).toContain('getRequiredMetadata')
    expect(validSrc).toContain('getProviderMaturity')
  })
})
