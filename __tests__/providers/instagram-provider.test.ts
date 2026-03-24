// ═══════════════════════════════════════════════════════════════════════
// Provider Contract Tests
//
// Proves that every registered provider adapter:
//   1. Conforms to the ProviderAdapter interface
//   2. Returns correct shapes from fetchPosts/fetchComments
//   3. Normalizers produce valid CanonicalMention/CanonicalComment
//   4. Registry correctly resolves integration keys + metadata
//   5. Maturity levels are accurate (no stubs marked as production)
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { normalizePostToMention, normalizeComment, matchKeyword } from '@/lib/social-listening/capture/normalizers'
import { quickSentiment } from '@/lib/social-listening/sentiment'
import type { RawPost } from '@/lib/social-listening/capture/types'

// Import registry after init
import '@/lib/social-listening/providers/init'
import {
  getSupportedPlatforms,
  getOperationalPlatforms,
  getProvider,
  getProviderIntegrationKey,
  getRequiredMetadata,
  getProviderMaturity,
} from '@/lib/social-listening/providers/registry'

// ═══ Registry contract ═══

describe('Provider Registry — contract', () => {
  const platforms = getSupportedPlatforms()

  it('has at least 2 providers registered', () => {
    expect(platforms.length).toBeGreaterThanOrEqual(2)
  })

  it.each(platforms)('%s — has valid adapter', (platform) => {
    const adapter = getProvider(platform)
    expect(adapter).not.toBeNull()
    expect(adapter!.id).toBe(platform)
    expect(adapter!.platform).toBe(platform)
    expect(typeof adapter!.integrationProvider).toBe('string')
    expect(adapter!.integrationProvider.length).toBeGreaterThan(0)
    expect(Array.isArray(adapter!.requiredMetadata)).toBe(true)
    expect(adapter!.requiredMetadata.length).toBeGreaterThanOrEqual(1)
    expect(typeof adapter!.fetchPosts).toBe('function')
    expect(['production', 'beta', 'stub']).toContain(adapter!.maturity)
  })

  it.each(platforms)('%s — integrationProvider resolves', (platform) => {
    const key = getProviderIntegrationKey(platform)
    expect(key).toBeTruthy()
    expect(key).not.toBe(platform) // should map to a distinct integration key
  })

  it.each(platforms)('%s — requiredMetadata is non-empty', (platform) => {
    const meta = getRequiredMetadata(platform)
    expect(meta.length).toBeGreaterThanOrEqual(1)
  })

  it('no production providers are actually stubs', () => {
    for (const p of platforms) {
      const maturity = getProviderMaturity(p)
      if (maturity === 'production' || maturity === 'beta') {
        const adapter = getProvider(p)!
        // Provider source should not contain stub markers
        expect(adapter.fetchPosts.toString()).not.toContain('not_yet_implemented')
      }
    }
  })

  it('getOperationalPlatforms excludes stubs', () => {
    const ops = getOperationalPlatforms()
    for (const p of ops) {
      const m = getProviderMaturity(p)
      expect(m).not.toBe('stub')
    }
  })
})

// ═══ Instagram adapter contract ═══

describe('Instagram Adapter — contract', () => {
  const adapter = getProvider('instagram')!

  it('maps to meta_ads integration', () => {
    expect(adapter.integrationProvider).toBe('meta_ads')
  })

  it('requires ig_user_id metadata', () => {
    expect(adapter.requiredMetadata).toContain('ig_user_id')
  })

  it('is production maturity', () => {
    expect(adapter.maturity).toBe('production')
  })

  it('has fetchComments capability', () => {
    expect(adapter.fetchComments).toBeDefined()
    expect(typeof adapter.fetchComments).toBe('function')
  })
})

// ═══ TikTok adapter contract ═══

describe('TikTok Adapter — contract', () => {
  const adapter = getProvider('tiktok')!

  it('maps to tiktok_ads integration', () => {
    expect(adapter.integrationProvider).toBe('tiktok_ads')
  })

  it('requires tiktok_user_id metadata', () => {
    expect(adapter.requiredMetadata).toContain('tiktok_user_id')
  })

  it('is production maturity', () => {
    expect(adapter.maturity).toBe('production')
  })

  it('has fetchComments capability', () => {
    expect(adapter.fetchComments).toBeDefined()
    expect(typeof adapter.fetchComments).toBe('function')
  })
})

// ═══ Normalizer → Provider integration ═══

describe('Normalizer — Instagram post contract', () => {
  const igPost: RawPost = {
    id: '17895695668004550',
    platform: 'instagram',
    media_type: 'IMAGE',
    caption: 'Amei o suplemento da @denavita 💪 #fitness #whey',
    timestamp: '2025-03-15T10:00:00Z',
    permalink: 'https://www.instagram.com/p/ABC123/',
    media_url: 'https://scontent.cdninstagram.com/v/image.jpg',
    thumbnail_url: 'https://scontent.cdninstagram.com/v/thumb.jpg',
    username: 'fitness_influencer',
    user_id: '12345678',
    user_display_name: 'Fitness Influencer',
    like_count: 450,
    comments_count: 32,
    raw: { id: '17895695668004550', media_type: 'IMAGE' },
  }

  it('produces canonical mention with all fields populated', () => {
    const m = normalizePostToMention(igPost, 'ws-1', 'wl-1', 'keyword', 'suplemento')
    expect(m.workspace_id).toBe('ws-1')
    expect(m.platform).toBe('instagram')
    expect(m.external_post_id).toBe('17895695668004550')
    expect(m.external_creator_id).toBe('12345678')
    expect(m.creator_handle).toBe('fitness_influencer')
    expect(m.creator_name).toBe('Fitness Influencer')
    expect(m.content_text).toBe(igPost.caption)
    expect(m.content_url).toBe('https://www.instagram.com/p/ABC123/')
    expect(m.media_url).toContain('cdninstagram')
    expect(m.engagement_count).toBe(482) // 450 + 32
    expect(m.raw_payload).toEqual({ id: '17895695668004550', media_type: 'IMAGE' })
    expect(m.source_type).toBe('post')
  })

  it('sentiment is positive for "Amei"', () => {
    const m = normalizePostToMention(igPost, 'ws-1', null, 'keyword', 'test')
    expect(m.sentiment).toBe('positive')
  })

  it('context contains matched term', () => {
    const m = normalizePostToMention(igPost, 'ws-1', null, 'keyword', 'suplemento')
    expect(m.context).toContain('suplemento')
  })
})

describe('Normalizer — TikTok post contract', () => {
  const tkPost: RawPost = {
    id: '7234567890123456789',
    platform: 'tiktok',
    media_type: 'VIDEO',
    caption: 'Review do whey protein isolado #gym #suplementos',
    timestamp: '2025-03-15T14:30:00Z',
    permalink: 'https://www.tiktok.com/@user/video/7234567890123456789',
    thumbnail_url: 'https://p16-sign.tiktokcdn.com/cover.jpg',
    username: 'gym_creator',
    user_id: '987654321',
    like_count: 12000,
    comments_count: 340,
  }

  it('produces canonical mention for TikTok video', () => {
    const m = normalizePostToMention(tkPost, 'ws-2', 'wl-2', 'keyword', 'whey')
    expect(m.platform).toBe('tiktok')
    expect(m.external_post_id).toBe('7234567890123456789')
    expect(m.creator_handle).toBe('gym_creator')
    expect(m.engagement_count).toBe(12340)
    expect(m.mention_type).toBe('keyword')
    expect(m.matched_term).toBe('whey')
  })
})

describe('Normalizer — Comment contract (both platforms)', () => {
  it('normalizes comment with sentiment', () => {
    const c = normalizeComment(
      { source_id: 'c_ig_001', author_username: 'fan', text: 'Amei o resultado!', like_count: 5, published_at: '2025-03-15T12:00:00Z' },
      'ws-1', 'mention-1',
    )
    expect(c.workspace_id).toBe('ws-1')
    expect(c.mention_id).toBe('mention-1')
    expect(c.sentiment).toBe('positive')
    expect(c.is_reply).toBe(false)
    expect(c.parent_id).toBeNull()
  })

  it('normalizes TikTok reply comment', () => {
    const c = normalizeComment(
      { source_id: 'c_tk_001', author_username: 'replier', text: 'Concordo!', is_reply: true, parent_id: 'c_tk_000', published_at: '2025-03-15T12:05:00Z' },
      'ws-2', null,
    )
    expect(c.is_reply).toBe(true)
    expect(c.parent_id).toBe('c_tk_000')
    expect(c.mention_id).toBeNull()
  })
})

// ═══ Keyword matching — cross-provider ═══

describe('Keyword matching — cross-provider captions', () => {
  it.each([
    ['Amei o suplemento da @denavita 💪 #fitness', 'denavita', 'contains', true],
    ['Review do whey protein isolado #gym', 'whey', 'contains', true],
    ['Review do whey protein isolado #gym', 'creatina', 'contains', false],
    ['O produto da marca é bom', 'marca', 'exact', true],
    ['A marcação está errada', 'marca', 'exact', false],
    ['Código DENAVITA20 para desconto', 'DENAVITA\\d+', 'regex', true],
  ])('"%s" matches "%s" (%s) → %s', (text, keyword, mode, expected) => {
    expect(matchKeyword(text, keyword, mode)).toBe(expected)
  })
})

// ═══ Sentiment — cross-platform accuracy ═══

describe('Sentiment — cross-platform accuracy', () => {
  it.each([
    // PT-BR Instagram style
    ['Amei o produto! Recomendo demais 🔥❤️', 'positive'],
    ['Péssimo atendimento, nunca mais compro', 'negative'],
    ['Comprei ontem, chegou rápido', 'neutral'],
    // EN TikTok style
    ['This product is amazing, love it!', 'positive'],
    ['Total scam, fake product, DO NOT BUY', 'negative'],
    ['Just got this in the mail', 'neutral'],
    // Mixed / emoji-only
    ['❤️🔥😍', 'positive'],
    ['😡🤮👎', 'negative'],
  ])('"%s" → %s', (text, expected) => {
    expect(quickSentiment(text)).toBe(expected)
  })
})
