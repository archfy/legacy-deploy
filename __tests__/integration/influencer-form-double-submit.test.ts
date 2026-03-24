// ═══════════════════════════════════════════════════════════════════════
// influencer-form-double-submit.test.ts
// Proves: double submit is blocked at mutation state + surface level.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import {
  createMutationState, startMutation, canSubmit,
} from '@/lib/influencers/mutation-state'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8')

describe('Double submit — mutation state blocks concurrent operations', () => {
  it('canSubmit is true when idle', () => {
    const s = createMutationState()
    expect(canSubmit(s)).toBe(true)
  })

  it('canSubmit is false when submitting', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    expect(s.phase).toBe('submitting')
    expect(canSubmit(s)).toBe(false)
  })

  it('second startMutation while submitting → blocked phase', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    s = startMutation(s, 'op-2')
    expect(s.phase).toBe('blocked')
    expect(canSubmit(s)).toBe(false)
  })

  it('blocked state prevents any further action until resolved', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    s = startMutation(s, 'op-2') // → blocked
    s = startMutation(s, 'op-3') // still blocked
    expect(s.phase).toBe('blocked')
  })
})

describe('Double submit — surface layer blocks at UI', () => {
  it('InfluencersTab handleSave checks canSave before proceeding', () => {
    const src = read('app/(student)/metricas/InfluencersTab.tsx')
    // handleSave must check canSave FIRST
    const handleSaveBlock = src.slice(src.indexOf('async function handleSave'), src.indexOf('async function handleToggleActive'))
    const canSaveIndex = handleSaveBlock.indexOf('d.canSave')
    const fetchIndex = handleSaveBlock.indexOf('saveInfluencerMutation')
    expect(canSaveIndex).toBeLessThan(fetchIndex)
    expect(canSaveIndex).toBeGreaterThan(0)
  })

  it('InfluencersTab shows toast when double submit attempted', () => {
    const src = read('app/(student)/metricas/InfluencersTab.tsx')
    expect(src).toContain("!d.canSave")
    expect(src).toContain("Operação em andamento")
  })

  it('useInfluencersOps exposes canSave derived from mutation state', () => {
    const src = read('lib/hooks/useInfluencersOps.ts')
    expect(src).toContain('canSave: canSubmit(saveMutation)')
  })

  it('handleSave manages full mutation lifecycle: start → succeed/fail', () => {
    const src = read('app/(student)/metricas/InfluencersTab.tsx')
    const block = src.slice(src.indexOf('async function handleSave'), src.indexOf('async function handleToggleActive'))
    expect(block).toContain('startMutation(prev, opId)')
    expect(block).toContain('succeedMutation(prev, result)')
    expect(block).toContain('failMutation(prev, result)')
  })
})

describe('Double submit — goals save in Performance', () => {
  it('usePerformanceDashboard blocks goals save when already submitting', () => {
    const src = read('lib/hooks/usePerformanceDashboard.ts')
    expect(src).toContain('canSubmit(goalsMutation)')
    // persistGoals must check canSubmit before proceeding
    const persistBlock = src.slice(src.indexOf('async function persistGoals'), src.indexOf('function onSyncComplete'))
    const canSubmitIndex = persistBlock.indexOf('canSubmit(goalsMutation)')
    const startIndex = persistBlock.indexOf('startMutation')
    expect(canSubmitIndex).toBeLessThan(startIndex)
  })

  it('blocked goals save emits GOAL_SAVE_BLOCKED event', () => {
    const src = read('lib/hooks/usePerformanceDashboard.ts')
    expect(src).toContain('GOAL_SAVE_BLOCKED')
  })
})
