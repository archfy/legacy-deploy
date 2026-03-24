// ═══════════════════════════════════════════════════════════════════════
// Creator Media Kit — behavioral tests
// Proves auto-generation, manual save, fetch, persistence
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const { client: mockClient, seed, dump, reset } = createStatefulDb()
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockClient }))
vi.spyOn(console, 'log').mockImplementation(() => {})

const { getMediaKit, saveMediaKit, generateMediaKit } = await import('@/lib/creators/media-kit')
const WS = 'ws-mk-test'

describe('Media Kit — auto-generation', () => {
  beforeEach(() => {
    reset()
    seed('creator_profiles', [{
      id: 'c1', workspace_id: WS, canonical_name: 'Kit Creator',
      primary_platform: 'instagram', primary_handle: '@kit', bio: 'Lifestyle creator', is_active: true,
    }])
    seed('creator_platform_profiles', [
      { id: 'pp1', creator_id: 'c1', platform: 'instagram', handle: '@kit', followers_count: 200000, engagement_rate: 4.0 },
      { id: 'pp2', creator_id: 'c1', platform: 'tiktok', handle: '@kit_tk', followers_count: 80000, engagement_rate: 6.1 },
    ])
  })

  it('generates headline with name and follower count', async () => {
    const { kit, error } = await generateMediaKit('c1', WS)
    expect(error).toBeNull()
    expect(kit!.headline).toContain('Kit Creator')
    expect(kit!.headline).toContain('280') // 200K + 80K
  })

  it('generates platform summary with both platforms', async () => {
    const { kit } = await generateMediaKit('c1', WS)
    expect(kit!.platform_summary_json).toHaveLength(2)
    const ig = kit!.platform_summary_json.find((p: { platform: string }) => p.platform === 'instagram')
    expect(ig!.followers).toBe(200000)
  })

  it('uses bio from profile', async () => {
    const { kit } = await generateMediaKit('c1', WS)
    expect(kit!.short_bio).toBe('Lifestyle creator')
  })

  it('generates audience_summary with totals', async () => {
    const { kit } = await generateMediaKit('c1', WS)
    expect(kit!.audience_summary).toContain('seguidores')
    expect(kit!.audience_summary).toContain('engajamento')
  })

  it('persists in DB', async () => {
    await generateMediaKit('c1', WS)
    const rows = dump('creator_media_kits')
    expect(rows.length).toBe(1)
    expect(rows[0].creator_id).toBe('c1')
  })
})

describe('Media Kit — manual save and fetch', () => {
  beforeEach(() => { reset() })

  it('saves and retrieves manual media kit', async () => {
    const { kit } = await saveMediaKit('c1', WS, {
      headline: 'Custom Headline',
      short_bio: 'Custom bio text',
      categories: ['fitness', 'beleza', 'saúde'],
      audience_summary: '100K seguidores',
      platform_summary_json: [{ platform: 'instagram', handle: '@test', followers: 100000, engagement_rate: 3.5 }],
      links_json: [{ label: 'Site', url: 'https://example.com' }],
    })
    expect(kit!.headline).toBe('Custom Headline')
    expect(kit!.categories).toEqual(['fitness', 'beleza', 'saúde'])

    const { kit: fetched } = await getMediaKit('c1')
    expect(fetched!.headline).toBe('Custom Headline')
    expect(fetched!.links_json).toHaveLength(1)
  })

  it('upserts (overwrites) on second save', async () => {
    await saveMediaKit('c1', WS, { headline: 'V1' })
    await saveMediaKit('c1', WS, { headline: 'V2' })

    const { kit } = await getMediaKit('c1')
    expect(kit!.headline).toBe('V2')
  })
})

describe('Media Kit — empty state', () => {
  beforeEach(() => { reset() })

  it('returns null when no kit exists', async () => {
    const { kit, error } = await getMediaKit('nonexistent')
    // Either null kit or error from DB
    expect(kit === null || error !== null).toBe(true)
  })
})
