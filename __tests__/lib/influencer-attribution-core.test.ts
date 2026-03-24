// ═══════════════════════════════════════════════════════════════════════
// __tests__/lib/influencer-attribution-core.test.ts
// Tests for lib/influencers/attribution.ts — mapAttributionToInfluencers
// and lib/influencers/coupons.ts, lib/influencers/formats.ts
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { mapAttributionToInfluencers } from '@/lib/influencers/attribution'
import { buildUtmFullUrl, getCurrentMonth } from '@/lib/influencers/formats'

describe('mapAttributionToInfluencers', () => {
  it('maps GA4 data to influencers by utm_source', () => {
    const influencers = [
      { id: 'i1', name: 'Inf A', utm_source: 'inf_a', coupon_code: 'A10' },
      { id: 'i2', name: 'Inf B', utm_source: 'inf_b', coupon_code: 'B20' },
      { id: 'i3', name: 'Inf C', utm_source: null, coupon_code: 'C30' },
    ]
    const sourceMap = new Map([
      ['inf_a', { sessions: 500, conversions: 25 }],
      ['inf_b', { sessions: 200, conversions: 10 }],
    ])

    const result = mapAttributionToInfluencers(influencers, sourceMap)
    expect(result).toHaveLength(3)
    expect(result[0].sessions).toBe(500)
    expect(result[0].conversions).toBe(25)
    expect(result[0].conversion_rate).toBe(5) // 25/500 * 100
    expect(result[2].sessions).toBe(0) // no utm_source match
  })

  it('returns zero for missing sources', () => {
    const influencers = [{ id: 'i1', name: 'X', utm_source: 'unknown', coupon_code: 'X' }]
    const sourceMap = new Map<string, { sessions: number; conversions: number }>()
    const result = mapAttributionToInfluencers(influencers, sourceMap)
    expect(result[0].sessions).toBe(0)
    expect(result[0].conversion_rate).toBe(0)
  })

  it('handles empty influencers', () => {
    expect(mapAttributionToInfluencers([], new Map())).toHaveLength(0)
  })
})

describe('buildUtmFullUrl', () => {
  it('builds URL with UTM params', () => {
    const url = buildUtmFullUrl('example.com', 'inf_maria', 'influencer', 'launch')
    expect(url).toContain('utm_source=inf_maria')
    expect(url).toContain('utm_medium=influencer')
    expect(url).toContain('utm_campaign=launch')
    expect(url).toMatch(/^https:\/\//)
  })

  it('preserves existing protocol', () => {
    const url = buildUtmFullUrl('https://shop.com/product', 'src', 'med', 'camp')
    expect(url).toMatch(/^https:\/\/shop\.com/)
  })

  it('returns null for empty url', () => {
    expect(buildUtmFullUrl('', 'src', 'med', 'camp')).toBeNull()
    expect(buildUtmFullUrl('   ', 'src', 'med', 'camp')).toBeNull()
  })
})

describe('getCurrentMonth', () => {
  it('returns YYYY-MM format', () => {
    const m = getCurrentMonth()
    expect(m).toMatch(/^\d{4}-\d{2}$/)
  })
})
