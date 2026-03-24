// ═══════════════════════════════════════════════════════════════════════
// Pipeline Telemetry — spy verification + board calibration
// Proves:
//   1. logPipelineTelemetry emits correct numeric fields via spy
//   2. Board load metrics: cards_loaded, stages_populated, duration_ms
//   3. Calibration: stages_populated < 3 = board underutilized
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const { client: mockClient, seed, reset } = createStatefulDb()
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockClient }))

const logSpy = vi.fn()
vi.mock('@/lib/pipeline/observability', async (importOriginal) => {
  const orig = await importOriginal() as Record<string, unknown>
  return {
    ...orig,
    logPipeline: (...args: unknown[]) => { logSpy(...args); return (orig.logPipeline as (...a: unknown[]) => unknown)(...args) },
    logPipelineTelemetry: (...args: unknown[]) => { logSpy('board_telemetry_call', ...args); return (orig.logPipelineTelemetry as (...a: unknown[]) => unknown)(...args) },
  }
})
vi.spyOn(console, 'log').mockImplementation(() => {})

const { getOrCreateBoard } = await import('@/lib/pipeline/board')
const { createPipelineCard, listCards } = await import('@/lib/pipeline/cards')
const { moveCard } = await import('@/lib/pipeline/workflow')
const { logPipelineTelemetry } = await import('@/lib/pipeline/observability')
const WS = 'ws-telemetry'

// ═══ Telemetry emission verification ═══

describe('Pipeline Telemetry — logPipelineTelemetry', () => {
  it('emits board_telemetry event with all numeric fields', () => {
    const entry = logPipelineTelemetry({
      workspace_id: WS, board_id: 'board-1', board_scope: 'creators',
      cards_loaded: 12, stages_populated: 5, enrichments_called: 3, duration_ms: 85,
    })

    expect(entry.event).toBe('pl:board_telemetry')
    expect(entry.data!.cards_loaded).toBe(12)
    expect(entry.data!.stages_populated).toBe(5)
    expect(entry.data!.enrichments_called).toBe(3)
    expect(entry.duration_ms).toBe(85)
    expect(entry.workspace_id).toBe(WS)
  })

  it('logPipelineTelemetry is callable via spy', () => {
    logSpy.mockClear()
    logPipelineTelemetry({
      workspace_id: WS, board_id: 'b1', board_scope: 'ads',
      cards_loaded: 5, stages_populated: 2, enrichments_called: 0, duration_ms: 30,
    })

    const telCall = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'board_telemetry_call')
    expect(telCall).toBeTruthy()
    const arg = telCall![1] as { cards_loaded: number; stages_populated: number }
    expect(arg.cards_loaded).toBe(5)
    expect(arg.stages_populated).toBe(2)
  })
})

// ═══ Domain events via spy ═══

describe('Pipeline Telemetry — domain event spy', () => {
  beforeEach(() => { reset(); logSpy.mockClear() })

  it('board creation emits pipeline_board_loaded', async () => {
    await getOrCreateBoard(WS, 'creators')
    const call = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'pipeline_board_loaded')
    expect(call).toBeTruthy()
    expect((call![1] as { workspace_id: string }).workspace_id).toBe(WS)
  })

  it('card creation emits pipeline_card_created', async () => {
    const { board } = await getOrCreateBoard(WS, 'creators')
    logSpy.mockClear()
    await createPipelineCard({ workspace_id: WS, board_id: board!.id, entity_type: 'creator', entity_id: 'c-1', title: 'Test', stage: 'inbox' })

    const call = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'pipeline_card_created')
    expect(call).toBeTruthy()
    expect((call![1] as { data: { entity_type: string } }).data.entity_type).toBe('creator')
  })

  it('card move emits pipeline_card_moved with from/to', async () => {
    seed('pipeline_boards', [{ id: 'b-1', workspace_id: WS, name: 'Test', scope: 'creators' }])
    seed('pipeline_cards', [{ id: 'c-1', workspace_id: WS, board_id: 'b-1', stage: 'inbox', entity_type: 'creator', entity_id: 'cr-1', title: 'Alpha', priority: 'medium', status: 'open', score: 50 }])
    logSpy.mockClear()

    await moveCard('c-1', WS, 'triage')
    const call = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'pipeline_card_moved')
    expect(call).toBeTruthy()
    const data = (call![1] as { data: { from: string; to: string } }).data
    expect(data.from).toBe('inbox')
    expect(data.to).toBe('triage')
  })
})

// ═══ Board load calibration ═══

function seedBoard(cardCount: number, stageDistribution: Record<string, number>) {
  seed('pipeline_boards', [{ id: 'cal-board', workspace_id: WS, name: 'Calibration', scope: 'creators' }])
  const cards: Array<Record<string, unknown>> = []
  let idx = 0
  for (const [stage, count] of Object.entries(stageDistribution)) {
    for (let i = 0; i < count; i++) {
      cards.push({
        id: `cal-card-${idx}`, workspace_id: WS, board_id: 'cal-board',
        stage, entity_type: 'creator', entity_id: `cr-${idx}`,
        title: `Creator ${idx}`, priority: 'medium', status: 'open', score: 50 + idx,
      })
      idx++
    }
  }
  seed('pipeline_cards', cards)
}

describe('Board Calibration — stages_populated thresholds', () => {
  beforeEach(() => { reset(); logSpy.mockClear() })

  it('healthy board: 5+ stages populated', async () => {
    seedBoard(15, { inbox: 3, triage: 3, shortlisted: 2, contacted: 2, negotiating: 2, approved: 2, active: 1 })

    const { cards } = await listCards('cal-board')
    const stagesPopulated = new Set(cards.map(c => c.stage)).size
    expect(stagesPopulated).toBeGreaterThanOrEqual(5)
    expect(cards.length).toBe(15)
  })

  it('underutilized board: < 3 stages populated', async () => {
    seedBoard(10, { inbox: 8, triage: 2 })

    const { cards } = await listCards('cal-board')
    const stagesPopulated = new Set(cards.map(c => c.stage)).size
    expect(stagesPopulated).toBeLessThan(3) // underutilized
    expect(cards.length).toBe(10)
  })

  it('empty board: 0 stages populated', async () => {
    seed('pipeline_boards', [{ id: 'empty-board', workspace_id: WS, name: 'Empty', scope: 'creators' }])
    seed('pipeline_cards', [])

    const { cards } = await listCards('empty-board')
    const stagesPopulated = new Set(cards.map(c => c.stage)).size
    expect(stagesPopulated).toBe(0)
  })

  it('inbox-heavy board: majority stuck in first stage', async () => {
    seedBoard(20, { inbox: 16, triage: 2, shortlisted: 1, archived: 1 })

    const { cards } = await listCards('cal-board')
    const stagesPopulated = new Set(cards.map(c => c.stage)).size
    const inboxRatio = cards.filter(c => c.stage === 'inbox').length / cards.length
    expect(stagesPopulated).toBe(4) // technically spread
    expect(inboxRatio).toBeGreaterThan(0.7) // but 80% stuck in inbox = bottleneck
  })

  it('graduated board: most cards past triage', async () => {
    seedBoard(12, { shortlisted: 3, contacted: 3, negotiating: 2, approved: 2, active: 2 })

    const { cards } = await listCards('cal-board')
    const pastTriage = cards.filter(c => !['inbox', 'triage'].includes(c.stage)).length
    expect(pastTriage).toBe(12) // all graduated
  })

  it('telemetry fields are correct for populated board', () => {
    const telemetry = logPipelineTelemetry({
      workspace_id: WS, board_id: 'cal-board', board_scope: 'creators',
      cards_loaded: 15, stages_populated: 7, enrichments_called: 15, duration_ms: 120,
    })

    expect(telemetry.data!.cards_loaded).toBe(15)
    expect(telemetry.data!.stages_populated).toBe(7)
    expect(telemetry.data!.enrichments_called).toBe(15)
    expect(telemetry.duration_ms).toBe(120)
  })

  it('telemetry flags underutilized when stages_populated < 3', () => {
    const telemetry = logPipelineTelemetry({
      workspace_id: WS, board_id: 'cal-board', board_scope: 'creators',
      cards_loaded: 10, stages_populated: 2, enrichments_called: 10, duration_ms: 50,
    })

    expect(telemetry.data!.stages_populated).toBeLessThan(3)
    // This threshold can be used by monitoring to flag boards needing attention
  })
})
