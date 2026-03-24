import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const { client: mockClient, seed, dump, reset } = createStatefulDb()
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockClient }))
vi.spyOn(console, 'log').mockImplementation(() => {})

const { linkAdUsage, unlinkAdUsage, listAdFlags, getAdFlag } = await import('@/lib/ads-usage/flags')
const { findCardsForEntity, findAdFlagsForEntity, ensureCardForEntity } = await import('@/lib/pipeline/linking')
const WS = 'ws-adlink-test'

describe('Ad Usage Linking — CRUD', () => {
  beforeEach(() => { reset() })

  it('links entity to ad usage', async () => {
    const { flag, error } = await linkAdUsage(WS, {
      entity_type: 'creator', entity_id: 'c-1', ad_platform: 'meta',
      campaign_name: 'Summer 2026', ad_name: 'Reel #1',
    })
    expect(error).toBeNull()
    expect(flag!.entity_type).toBe('creator')
    expect(flag!.campaign_name).toBe('Summer 2026')
    expect(dump('ad_usage_flags').length).toBe(1)
  })

  it('lists ad flags for workspace', async () => {
    seed('ad_usage_flags', [
      { id: 'af-1', workspace_id: WS, entity_type: 'creator', entity_id: 'c-1', ad_platform: 'meta', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
      { id: 'af-2', workspace_id: WS, entity_type: 'post', entity_id: 'p-1', ad_platform: 'google', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
    ])

    const { flags } = await listAdFlags(WS)
    expect(flags.length).toBe(2)
  })

  it('filters ad flags by entity_type', async () => {
    seed('ad_usage_flags', [
      { id: 'af-3', workspace_id: WS, entity_type: 'creator', entity_id: 'c-2', ad_platform: 'meta', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
      { id: 'af-4', workspace_id: WS, entity_type: 'post', entity_id: 'p-2', ad_platform: 'google', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
    ])

    const { flags } = await listAdFlags(WS, 'creator')
    expect(flags.length).toBe(1)
    expect(flags[0].entity_type).toBe('creator')
  })

  it('gets ad flag by id', async () => {
    const { flag: created } = await linkAdUsage(WS, { entity_type: 'mention', entity_id: 'm-1', ad_platform: 'tiktok' })
    const { flag } = await getAdFlag(created!.id, WS)
    expect(flag!.ad_platform).toBe('tiktok')
  })

  it('unlinks ad usage', async () => {
    const { flag: created } = await linkAdUsage(WS, { entity_type: 'creator', entity_id: 'c-1', ad_platform: 'meta' })
    expect(dump('ad_usage_flags').length).toBe(1)

    const { error } = await unlinkAdUsage(created!.id, WS)
    expect(error).toBeNull()
  })
})

describe('Cross-block Linking — pipeline ↔ ads', () => {
  beforeEach(() => { reset() })

  it('finds ad flags for entity', async () => {
    seed('ad_usage_flags', [
      { id: 'af-1', workspace_id: WS, entity_type: 'creator', entity_id: 'c-1', ad_platform: 'meta', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
      { id: 'af-2', workspace_id: WS, entity_type: 'creator', entity_id: 'c-1', ad_platform: 'google', status: 'paused', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
    ])

    const flags = await findAdFlagsForEntity(WS, 'creator', 'c-1')
    expect(flags.length).toBe(2)
  })

  it('finds pipeline cards for entity', async () => {
    seed('pipeline_boards', [{ id: 'b-1', workspace_id: WS, name: 'Test', scope: 'creators' }])
    seed('pipeline_cards', [
      { id: 'pc-1', workspace_id: WS, board_id: 'b-1', stage: 'inbox', entity_type: 'creator', entity_id: 'c-1', title: 'Alpha', priority: 'medium', status: 'open', score: 0 },
    ])

    const cards = await findCardsForEntity(WS, 'creator', 'c-1')
    expect(cards.length).toBe(1)
    expect(cards[0].title).toBe('Alpha')
  })

  it('ensureCardForEntity creates card if not exists', async () => {
    seed('pipeline_boards', [{ id: 'b-2', workspace_id: WS, name: 'Test', scope: 'creators' }])

    const { card, created } = await ensureCardForEntity(WS, 'b-2', 'mention', 'm-1', 'New Mention')
    expect(created).toBe(true)
    expect(card!.entity_type).toBe('mention')
    expect(card!.title).toBe('New Mention')
  })

  it('ensureCardForEntity returns existing card if already linked', async () => {
    seed('pipeline_boards', [{ id: 'b-3', workspace_id: WS, name: 'Test', scope: 'creators' }])
    seed('pipeline_cards', [
      { id: 'pc-existing', workspace_id: WS, board_id: 'b-3', stage: 'triage', entity_type: 'creator', entity_id: 'c-2', title: 'Existing', priority: 'high', status: 'open', score: 80 },
    ])

    const { card, created } = await ensureCardForEntity(WS, 'b-3', 'creator', 'c-2', 'Should Not Create')
    expect(created).toBe(false)
    expect(card!.id).toBe('pc-existing')
    expect(card!.title).toBe('Existing') // original title preserved
  })
})
