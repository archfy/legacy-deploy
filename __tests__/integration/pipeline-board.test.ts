import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const { client: mockClient, seed, dump, reset } = createStatefulDb()
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockClient }))
vi.spyOn(console, 'log').mockImplementation(() => {})

const { getOrCreateBoard, listBoards } = await import('@/lib/pipeline/board')
const { listCards, createPipelineCard } = await import('@/lib/pipeline/cards')
const WS = 'ws-pipeline-test'

describe('Pipeline Board — lifecycle', () => {
  beforeEach(() => { reset() })

  it('creates board on first access', async () => {
    const { board, error } = await getOrCreateBoard(WS, 'creators')
    expect(error).toBeNull()
    expect(board).toBeTruthy()
    expect(board!.scope).toBe('creators')
    expect(board!.workspace_id).toBe(WS)
    expect(dump('pipeline_boards').length).toBe(1)
  })

  it('returns same board on second access (idempotent)', async () => {
    const { board: b1 } = await getOrCreateBoard(WS, 'creators')
    const { board: b2 } = await getOrCreateBoard(WS, 'creators')
    expect(b1!.id).toBe(b2!.id)
    expect(dump('pipeline_boards').length).toBe(1)
  })

  it('creates separate boards for different scopes', async () => {
    await getOrCreateBoard(WS, 'creators')
    await getOrCreateBoard(WS, 'ads')
    expect(dump('pipeline_boards').length).toBe(2)
  })

  it('lists all boards for workspace', async () => {
    seed('pipeline_boards', [
      { id: 'b1', workspace_id: WS, name: 'Creators', scope: 'creators', created_at: new Date().toISOString() },
      { id: 'b2', workspace_id: WS, name: 'Ads', scope: 'ads', created_at: new Date().toISOString() },
    ])
    const { boards } = await listBoards(WS)
    expect(boards.length).toBe(2)
  })

  it('cards persist to board', async () => {
    const { board } = await getOrCreateBoard(WS, 'creators')
    await createPipelineCard({
      workspace_id: WS, board_id: board!.id,
      entity_type: 'creator', entity_id: 'c-1', title: 'Alpha Creator', stage: 'inbox',
    })
    const { cards } = await listCards(board!.id)
    expect(cards.length).toBe(1)
    expect(cards[0].entity_type).toBe('creator')
    expect(cards[0].stage).toBe('inbox')
  })

  it('card creation generates event', async () => {
    const { board } = await getOrCreateBoard(WS, 'creators')
    await createPipelineCard({
      workspace_id: WS, board_id: board!.id,
      entity_type: 'mention', entity_id: 'm-1', title: 'Test Mention',
    })
    const events = dump('pipeline_card_events')
    expect(events.length).toBe(1)
    expect(events[0].event_type).toBe('created')
  })
})
