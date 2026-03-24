import { describe, it, expect } from 'vitest'
import { __VALIDATE_PIPELINE_BLOCK__ } from '@/lib/pipeline/validate'
import {
  STAGES, CARD_TYPES, PRIORITIES,
  AD_PLATFORMS, BOARD_SCOPES, AD_ENTITY_TYPES,
  createBoardSchema, createCardSchema, moveCardSchema, linkAdSchema,
} from '@/lib/pipeline/contracts'

const validation = __VALIDATE_PIPELINE_BLOCK__()

describe('Migration v43 — validator confirms structural integrity', () => {
  it('validator passes', () => { expect(validation.passed).toBe(true) })
  it('all 4 tables exist', () => {
    const tables = validation.checks.filter(c => c.id.startsWith('V10_TABLE_'))
    expect(tables.length).toBe(4)
    expect(tables.every(c => c.passed)).toBe(true)
  })
  it('RLS enabled + policies', () => {
    expect(validation.checks.find(c => c.id === 'V10_RLS_ENABLE')?.passed).toBe(true)
    expect(validation.checks.find(c => c.id === 'V10_RLS_SERVICE_ROLE')?.passed).toBe(true)
    expect(validation.checks.find(c => c.id === 'V10_RLS_WS_MEMBER')?.passed).toBe(true)
  })
})

describe('Migration v43 — onConflict alignment', () => {
  it('db.ts has upsertBoard for pipeline_boards UNIQUE(workspace_id, scope)', async () => {
    const db = await import('@/lib/pipeline/db')
    expect(typeof db.upsertBoard).toBe('function')
  })

  it('db.ts has fetchCardsByEntity for direct WHERE query (N+1 fix)', async () => {
    const db = await import('@/lib/pipeline/db')
    expect(typeof db.fetchCardsByEntity).toBe('function')
  })

  it('db.ts has createCard for pipeline_cards', async () => {
    const db = await import('@/lib/pipeline/db')
    expect(typeof db.createCard).toBe('function')
    expect(typeof db.updateCard).toBe('function')
  })

  it('db.ts has insertCardEvent for pipeline_card_events', async () => {
    const db = await import('@/lib/pipeline/db')
    expect(typeof db.insertCardEvent).toBe('function')
  })

  it('db.ts has insertAdFlag + deleteAdFlag for ad_usage_flags', async () => {
    const db = await import('@/lib/pipeline/db')
    expect(typeof db.insertAdFlag).toBe('function')
    expect(typeof db.deleteAdFlag).toBe('function')
  })
})

describe('Migration v43 — CHECK constraint alignment with contracts.ts', () => {
  it('STAGES matches CHECK on pipeline_cards.stage', () => {
    expect(STAGES).toHaveLength(8)
    for (const s of STAGES) {
      expect(createCardSchema.safeParse({ workspace_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', board_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', entity_type: 'creator', entity_id: 'x', title: 'T', stage: s }).success).toBe(true)
    }
  })

  it('CARD_TYPES matches CHECK on pipeline_cards.entity_type', () => {
    expect(CARD_TYPES).toHaveLength(6)
    for (const t of CARD_TYPES) {
      expect(createCardSchema.safeParse({ workspace_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', board_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', entity_type: t, entity_id: 'x', title: 'T' }).success).toBe(true)
    }
  })

  it('PRIORITIES matches CHECK on pipeline_cards.priority', () => {
    expect(PRIORITIES).toHaveLength(4)
    for (const p of PRIORITIES) {
      expect(createCardSchema.safeParse({ workspace_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', board_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', entity_type: 'creator', entity_id: 'x', title: 'T', priority: p }).success).toBe(true)
    }
  })

  it('BOARD_SCOPES matches CHECK on pipeline_boards.scope', () => {
    expect(BOARD_SCOPES).toHaveLength(5)
    for (const s of BOARD_SCOPES) {
      expect(createBoardSchema.safeParse({ workspace_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', name: 'T', scope: s }).success).toBe(true)
    }
  })

  it('AD_PLATFORMS matches CHECK on ad_usage_flags.ad_platform', () => {
    expect(AD_PLATFORMS).toHaveLength(4)
    for (const p of AD_PLATFORMS) {
      expect(linkAdSchema.safeParse({ workspace_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', entity_type: 'creator', entity_id: 'x', ad_platform: p }).success).toBe(true)
    }
  })

  it('AD_ENTITY_TYPES matches CHECK on ad_usage_flags.entity_type', () => {
    expect(AD_ENTITY_TYPES).toHaveLength(3)
    for (const t of AD_ENTITY_TYPES) {
      expect(linkAdSchema.safeParse({ workspace_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', entity_type: t, entity_id: 'x' }).success).toBe(true)
    }
  })

  it('moveCardSchema only accepts valid STAGES', () => {
    for (const s of STAGES) {
      expect(moveCardSchema.safeParse({ workspace_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', to_stage: s }).success).toBe(true)
    }
    expect(moveCardSchema.safeParse({ workspace_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', to_stage: 'invalid' }).success).toBe(false)
  })
})
