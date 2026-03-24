import { describe, it, expect } from 'vitest'
import {
  STAGES, CARD_TYPES, PRIORITIES, CARD_STATUSES, EVENT_TYPES, AD_PLATFORMS, AD_STATUSES, BOARD_SCOPES,
  createBoardSchema, createCardSchema, moveCardSchema, linkAdSchema, unlinkAdSchema,
  isValidTransition,
  type PipelineBoard, type PipelineCard, type PipelineCardEvent, type AdUsageFlag, type CardDetail,
} from '@/lib/pipeline/contracts'
import { STAGE_DEFS } from '@/lib/pipeline/stages'
import { CARD_TYPE_DEFS } from '@/lib/pipeline/card-types'

const UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
const UUID2 = 'b1ffbc99-9c0b-4ef8-bb6d-6bb9bd380a22'

describe('Pipeline Contracts — enums', () => {
  it('STAGES has 8 stages', () => { expect(STAGES).toHaveLength(8) })
  it('CARD_TYPES has 6 types', () => { expect(CARD_TYPES).toHaveLength(6) })
  it('PRIORITIES has 4 levels', () => { expect(PRIORITIES).toHaveLength(4) })
  it('CARD_STATUSES has 4 statuses', () => { expect(CARD_STATUSES).toHaveLength(4) })
  it('EVENT_TYPES has 8 types', () => { expect(EVENT_TYPES).toHaveLength(8) })
  it('AD_PLATFORMS has 4 platforms', () => { expect(AD_PLATFORMS).toHaveLength(4) })
  it('AD_STATUSES has 4 statuses', () => { expect(AD_STATUSES).toHaveLength(4) })
  it('BOARD_SCOPES has 5 scopes', () => { expect(BOARD_SCOPES).toHaveLength(5) })
})

describe('Pipeline Contracts — stage/type definitions', () => {
  it('STAGE_DEFS covers all STAGES', () => {
    for (const s of STAGES) expect(STAGE_DEFS.find(d => d.key === s)).toBeTruthy()
  })
  it('CARD_TYPE_DEFS covers all CARD_TYPES', () => {
    for (const t of CARD_TYPES) expect(CARD_TYPE_DEFS.find(d => d.key === t)).toBeTruthy()
  })
  it('each stage has label and color', () => {
    for (const d of STAGE_DEFS) {
      expect(d.label.length).toBeGreaterThan(0)
      expect(d.color.length).toBeGreaterThan(0)
    }
  })
  it('each card type has icon', () => {
    for (const d of CARD_TYPE_DEFS) expect(d.icon.length).toBeGreaterThan(0)
  })
})

describe('Pipeline Contracts — type shapes', () => {
  it('PipelineBoard has workspace_id', () => {
    const b: Partial<PipelineBoard> = { workspace_id: 'ws1', scope: 'creators' }
    expect(b.scope).toBe('creators')
  })
  it('PipelineCard has entity_type and stage', () => {
    const c: Partial<PipelineCard> = { entity_type: 'creator', stage: 'inbox' }
    expect(c.stage).toBe('inbox')
  })
  it('PipelineCardEvent has from_stage and to_stage', () => {
    const e: Partial<PipelineCardEvent> = { from_stage: 'inbox', to_stage: 'triage' }
    expect(e.to_stage).toBe('triage')
  })
  it('AdUsageFlag has ad_platform', () => {
    const f: Partial<AdUsageFlag> = { ad_platform: 'meta', entity_type: 'creator' }
    expect(f.ad_platform).toBe('meta')
  })
  it('CardDetail has card + events + ad_flags', () => {
    const d: Partial<CardDetail> = { events: [], ad_flags: [] }
    expect(d.events).toEqual([])
  })
})

describe('Pipeline Contracts — createBoardSchema', () => {
  it('accepts valid', () => { expect(createBoardSchema.safeParse({ workspace_id: UUID, name: 'Test', scope: 'creators' }).success).toBe(true) })
  it('defaults scope to creators', () => {
    const r = createBoardSchema.safeParse({ workspace_id: UUID, name: 'Test' })
    expect(r.success && r.data.scope).toBe('creators')
  })
  it('rejects missing name', () => { expect(createBoardSchema.safeParse({ workspace_id: UUID }).success).toBe(false) })
})

describe('Pipeline Contracts — createCardSchema', () => {
  it('accepts valid', () => {
    expect(createCardSchema.safeParse({ workspace_id: UUID, board_id: UUID2, entity_type: 'creator', entity_id: 'c-1', title: 'Test' }).success).toBe(true)
  })
  it('defaults stage to inbox', () => {
    const r = createCardSchema.safeParse({ workspace_id: UUID, board_id: UUID2, entity_type: 'mention', entity_id: 'm-1', title: 'T' })
    expect(r.success && r.data.stage).toBe('inbox')
  })
  it('rejects invalid entity_type', () => {
    expect(createCardSchema.safeParse({ workspace_id: UUID, board_id: UUID2, entity_type: 'unknown', entity_id: '1', title: 'T' }).success).toBe(false)
  })
})

describe('Pipeline Contracts — moveCardSchema', () => {
  it('accepts valid', () => { expect(moveCardSchema.safeParse({ workspace_id: UUID, to_stage: 'triage' }).success).toBe(true) })
  it('rejects invalid stage', () => { expect(moveCardSchema.safeParse({ workspace_id: UUID, to_stage: 'invalid' }).success).toBe(false) })
})

describe('Pipeline Contracts — linkAdSchema', () => {
  it('accepts valid', () => {
    expect(linkAdSchema.safeParse({ workspace_id: UUID, entity_type: 'creator', entity_id: 'c-1' }).success).toBe(true)
  })
  it('defaults ad_platform to meta', () => {
    const r = linkAdSchema.safeParse({ workspace_id: UUID, entity_type: 'post', entity_id: 'p-1' })
    expect(r.success && r.data.ad_platform).toBe('meta')
  })
  it('rejects invalid entity_type', () => {
    expect(linkAdSchema.safeParse({ workspace_id: UUID, entity_type: 'campaign', entity_id: 'x' }).success).toBe(false)
  })
})

describe('Pipeline Contracts — unlinkAdSchema', () => {
  it('accepts valid', () => { expect(unlinkAdSchema.safeParse({ workspace_id: UUID, id: UUID2 }).success).toBe(true) })
  it('rejects non-uuid', () => { expect(unlinkAdSchema.safeParse({ workspace_id: 'x', id: 'y' }).success).toBe(false) })
})

describe('Pipeline Contracts — isValidTransition', () => {
  it('forward moves are valid', () => {
    expect(isValidTransition('inbox', 'triage')).toBe(true)
    expect(isValidTransition('triage', 'approved')).toBe(true)
  })
  it('backward moves are valid', () => { expect(isValidTransition('approved', 'triage')).toBe(true) })
  it('archive from any is valid', () => {
    for (const s of STAGES.filter(x => x !== 'archived')) {
      expect(isValidTransition(s, 'archived')).toBe(true)
    }
  })
  it('un-archive is invalid', () => { expect(isValidTransition('archived', 'inbox')).toBe(false) })
  it('self-move is invalid', () => { expect(isValidTransition('inbox', 'inbox')).toBe(false) })
})
