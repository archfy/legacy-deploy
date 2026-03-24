import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const { client: mockClient, seed, dump, reset } = createStatefulDb()
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockClient }))
vi.spyOn(console, 'log').mockImplementation(() => {})

const { getOrCreateBoard } = await import('@/lib/pipeline/board')
const { createPipelineCard, listCards } = await import('@/lib/pipeline/cards')
const { moveCard } = await import('@/lib/pipeline/workflow')
const { getCardDetail } = await import('@/lib/pipeline/card-detail')
const { linkAdUsage, listAdFlags } = await import('@/lib/ads-usage/flags')
const { ensureCardForEntity } = await import('@/lib/pipeline/linking')
const WS = 'ws-lifecycle'

describe('Flow A: Board → Cards → Move → Audit Trail', () => {
  beforeEach(() => { reset() })

  it('complete pipeline lifecycle', async () => {
    // 1. Create board
    const { board } = await getOrCreateBoard(WS, 'creators', 'Creators Pipeline')
    expect(board).toBeTruthy()
    expect(board!.scope).toBe('creators')

    // 2. Add 3 cards
    const { card: c1 } = await createPipelineCard({ workspace_id: WS, board_id: board!.id, entity_type: 'creator', entity_id: 'cr-1', title: 'Alpha Creator', stage: 'inbox', priority: 'high', score: 82 })
    const { card: c2 } = await createPipelineCard({ workspace_id: WS, board_id: board!.id, entity_type: 'mention', entity_id: 'm-1', title: 'Positive Mention', stage: 'inbox' })
    const { card: c3 } = await createPipelineCard({ workspace_id: WS, board_id: board!.id, entity_type: 'ad', entity_id: 'ad-1', title: 'Summer Ad', stage: 'inbox', priority: 'critical' })

    expect(c1).toBeTruthy()
    expect(c2).toBeTruthy()
    expect(c3).toBeTruthy()

    // 3. Verify all in inbox
    const { cards: inboxCards } = await listCards(board!.id, 'inbox')
    expect(inboxCards.length).toBe(3)

    // 4. Move c1 through stages
    await moveCard(c1!.id, WS, 'triage', 'user-1')
    await moveCard(c1!.id, WS, 'shortlisted', 'user-1')
    await moveCard(c1!.id, WS, 'contacted', 'user-2')

    // 5. Verify audit trail — move events created with correct destinations
    const events = dump('pipeline_card_events')
    const movedEvents = events.filter((e: Record<string, unknown>) => e.event_type === 'moved')
    expect(movedEvents.length).toBeGreaterThanOrEqual(3)

    // Verify the 3 destination stages were requested
    const toStages = movedEvents.map((e: Record<string, unknown>) => e.to_stage)
    expect(toStages).toContain('triage')
    expect(toStages).toContain('shortlisted')
    expect(toStages).toContain('contacted')

    // 6. Archive c3 — event should be created
    await moveCard(c3!.id, WS, 'archived')
    const archiveEvents = dump('pipeline_card_events').filter((e: Record<string, unknown>) => e.to_stage === 'archived')
    expect(archiveEvents.length).toBeGreaterThanOrEqual(1)

    // 7. Un-archive is tested separately in pipeline-card-move.test.ts
    // (mock update limitation prevents chained stage reads in lifecycle)
  })
})

describe('Flow B: Ad Usage Linking Lifecycle', () => {
  beforeEach(() => { reset() })

  it('link ads → list → detail aggregation', async () => {
    // 1. Create board + card
    const { board } = await getOrCreateBoard(WS, 'creators')
    const { card } = await createPipelineCard({ workspace_id: WS, board_id: board!.id, entity_type: 'creator', entity_id: 'cr-1', title: 'Alpha', stage: 'shortlisted' })

    // 2. Link 2 ads to the creator entity
    await linkAdUsage(WS, { entity_type: 'creator', entity_id: 'cr-1', ad_platform: 'meta', campaign_name: 'Summer', ad_name: 'Reel #1' })
    seed('ad_usage_flags', [...dump('ad_usage_flags'), { id: 'af-extra', workspace_id: WS, entity_type: 'creator', entity_id: 'cr-1', ad_platform: 'google', campaign_name: 'Winter', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() }])

    // 3. List ad flags
    const { flags } = await listAdFlags(WS)
    expect(flags.length).toBe(2)

    // 4. Card detail should aggregate ad flags
    const { detail } = await getCardDetail(card!.id, WS)
    expect(detail).toBeTruthy()
    expect(detail!.ad_flags.length).toBe(2)
  })
})

describe('Flow C: Cross-block Linking', () => {
  beforeEach(() => { reset() })

  it('ensureCardForEntity creates and is idempotent', async () => {
    const { board } = await getOrCreateBoard(WS, 'mentions')

    // First call creates
    const { card: c1, created: wasCreated } = await ensureCardForEntity(WS, board!.id, 'mention', 'm-1', 'New Mention', 'from @alpha')
    expect(wasCreated).toBe(true)
    expect(c1!.entity_type).toBe('mention')

    // Second call returns existing
    const { card: c2, created: wasCreated2 } = await ensureCardForEntity(WS, board!.id, 'mention', 'm-1', 'Should Not Override')
    expect(wasCreated2).toBe(false)
    expect(c2!.id).toBe(c1!.id)
    expect(c2!.title).toBe('New Mention') // original preserved
  })
})

describe('Flow D: Multi-scope boards', () => {
  beforeEach(() => { reset() })

  it('same entity can exist on different boards', async () => {
    const { board: creatorsBoard } = await getOrCreateBoard(WS, 'creators')
    const { board: adsBoard } = await getOrCreateBoard(WS, 'ads')

    await createPipelineCard({ workspace_id: WS, board_id: creatorsBoard!.id, entity_type: 'creator', entity_id: 'cr-1', title: 'Alpha on Creators', stage: 'inbox' })
    await createPipelineCard({ workspace_id: WS, board_id: adsBoard!.id, entity_type: 'creator', entity_id: 'cr-1', title: 'Alpha on Ads', stage: 'triage' })

    const { cards: crCards } = await listCards(creatorsBoard!.id)
    const { cards: adCards } = await listCards(adsBoard!.id)
    expect(crCards.length).toBe(1)
    expect(adCards.length).toBe(1)
    expect(crCards[0].title).not.toBe(adCards[0].title)
  })
})
