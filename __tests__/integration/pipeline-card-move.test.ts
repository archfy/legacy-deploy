import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'
import { isValidTransition } from '@/lib/pipeline/contracts'

const { client: mockClient, seed, dump, reset } = createStatefulDb()
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockClient }))
vi.spyOn(console, 'log').mockImplementation(() => {})

const { moveCard } = await import('@/lib/pipeline/workflow')
const { getCardDetail } = await import('@/lib/pipeline/card-detail')
const WS = 'ws-move-test'

function seedCard(stage = 'inbox') {
  seed('pipeline_boards', [{ id: 'board-1', workspace_id: WS, name: 'Test', scope: 'creators' }])
  seed('pipeline_cards', [{ id: 'card-1', workspace_id: WS, board_id: 'board-1', stage, entity_type: 'creator', entity_id: 'c-1', title: 'Alpha', priority: 'medium', status: 'open', score: 50 }])
}

describe('Pipeline Card Move — workflow', () => {
  beforeEach(() => { reset() })

  it('moves card from inbox to triage without error', async () => {
    seedCard('inbox')
    const { error } = await moveCard('card-1', WS, 'triage')
    expect(error).toBeNull()
    // Verify move event was created (mock update chain limitation on .select().single())
    const events = dump('pipeline_card_events')
    const moveEvt = events.find((e: Record<string, unknown>) => e.event_type === 'moved' && e.to_stage === 'triage')
    expect(moveEvt).toBeTruthy()
    expect(moveEvt.from_stage).toBe('inbox')
  })

  it('generates moved event with from/to', async () => {
    seedCard('inbox')
    await moveCard('card-1', WS, 'shortlisted', 'user-1')
    const events = dump('pipeline_card_events')
    const moveEvent = events.find((e: Record<string, unknown>) => e.event_type === 'moved')
    expect(moveEvent).toBeTruthy()
    expect(moveEvent.from_stage).toBe('inbox')
    expect(moveEvent.to_stage).toBe('shortlisted')
    expect(moveEvent.actor_id).toBe('user-1')
  })

  it('can always archive from any stage', async () => {
    seedCard('negotiating')
    const { error } = await moveCard('card-1', WS, 'archived')
    expect(error).toBeNull()
    // Verify archive event was created
    const events = dump('pipeline_card_events')
    const archEvt = events.find((e: Record<string, unknown>) => e.event_type === 'moved' && e.to_stage === 'archived')
    expect(archEvt).toBeTruthy()
    expect(archEvt.from_stage).toBe('negotiating')
  })

  it('cannot un-archive', async () => {
    seedCard('archived')
    const { error } = await moveCard('card-1', WS, 'inbox')
    expect(error).toBe('invalid_transition')
  })

  it('same stage is no-op (returns card without event)', async () => {
    seedCard('triage')
    const eventsBefore = dump('pipeline_card_events').length
    const { card } = await moveCard('card-1', WS, 'triage')
    expect(card!.stage).toBe('triage')
    expect(dump('pipeline_card_events').length).toBe(eventsBefore) // no new event
  })

  it('card not found returns error', async () => {
    const { error } = await moveCard('nonexistent', WS, 'triage')
    expect(error).toBeTruthy()
  })
})

describe('isValidTransition — pure logic', () => {
  it('inbox → triage valid', () => expect(isValidTransition('inbox', 'triage')).toBe(true))
  it('inbox → approved valid', () => expect(isValidTransition('inbox', 'approved')).toBe(true))
  it('inbox → archived valid', () => expect(isValidTransition('inbox', 'archived')).toBe(true))
  it('archived → inbox invalid', () => expect(isValidTransition('archived', 'inbox')).toBe(false))
  it('triage → triage invalid (self)', () => expect(isValidTransition('triage', 'triage')).toBe(false))
  it('active → archived valid', () => expect(isValidTransition('active', 'archived')).toBe(true))
})

describe('Card Detail — aggregation', () => {
  beforeEach(() => { reset() })

  it('aggregates card + events + ad flags', async () => {
    seedCard('shortlisted')
    seed('pipeline_card_events', [
      { id: 'ev-1', workspace_id: WS, card_id: 'card-1', event_type: 'created', to_stage: 'inbox', created_at: new Date().toISOString() },
      { id: 'ev-2', workspace_id: WS, card_id: 'card-1', event_type: 'moved', from_stage: 'inbox', to_stage: 'shortlisted', created_at: new Date().toISOString() },
    ])
    seed('ad_usage_flags', [
      { id: 'af-1', workspace_id: WS, entity_type: 'creator', entity_id: 'c-1', ad_platform: 'meta', status: 'active', created_at: new Date().toISOString(), observed_at: new Date().toISOString() },
    ])

    const { detail, error } = await getCardDetail('card-1', WS)
    expect(error).toBeNull()
    expect(detail!.card.title).toBe('Alpha')
    expect(detail!.events.length).toBe(2)
    expect(detail!.ad_flags.length).toBe(1)
    expect(detail!.ad_flags[0].ad_platform).toBe('meta')
  })
})
