// ═══════════════════════════════════════════════════════════════════════
// block3-mutation-state-flow.test.ts
// Proves: full mutation state lifecycle across the entire Bloco 3 stack.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import {
  createMutationState, startMutation, succeedMutation, failMutation, rollbackMutation, resetMutation, canSubmit,
  mutationSuccess, mutationFailure,
  clearIdempotencyCache, idempotencyKey, contentHash, checkIdempotent, recordOperation,
} from '@/lib/shared/mutation'
import { saveInfluencerMutation } from '@/lib/influencers/mutations'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8')

beforeEach(() => { clearIdempotencyCache(); vi.restoreAllMocks() })

describe('Full mutation state lifecycle', () => {
  it('idle → submitting → succeeded → idle (happy path)', () => {
    let s = createMutationState()
    expect(s.phase).toBe('idle')

    s = startMutation(s, 'op-1')
    expect(s.phase).toBe('submitting')
    expect(canSubmit(s)).toBe(false)

    s = succeedMutation(s, mutationSuccess('op-1', { id: 'x' }))
    expect(s.phase).toBe('succeeded')
    expect(canSubmit(s)).toBe(true)

    s = resetMutation()
    expect(s.phase).toBe('idle')
  })

  it('idle → submitting → failed → retry → succeeded', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    s = failMutation(s, mutationFailure('op-1', { code: 'E', reason_code: 'net', message: 'timeout', retryable: true }))
    expect(s.phase).toBe('retryable_failure')
    expect(canSubmit(s)).toBe(true) // can retry

    s = startMutation(s, 'op-1')
    expect(s.phase).toBe('submitting')
    expect(s.attempts).toBe(2) // second attempt

    s = succeedMutation(s, mutationSuccess('op-1'))
    expect(s.phase).toBe('succeeded')
  })

  it('idle → submitting → failed (non-retryable) → new op', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    s = failMutation(s, mutationFailure('op-1', { code: 'E', reason_code: 'bad', message: 'invalid', retryable: false }))
    expect(s.phase).toBe('failed')
    expect(canSubmit(s)).toBe(true) // can submit NEW operation

    s = startMutation(s, 'op-2')
    expect(s.phase).toBe('submitting')
    expect(s.attempts).toBe(1) // new op = reset attempts
  })

  it('idle → submitting → rolled_back → new op', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    s = rollbackMutation(s)
    expect(s.phase).toBe('rolled_back')
    expect(canSubmit(s)).toBe(true)

    s = startMutation(s, 'op-2')
    expect(s.phase).toBe('submitting')
  })

  it('submitting → double submit → blocked (dead end until reset)', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    s = startMutation(s, 'op-2')
    expect(s.phase).toBe('blocked')
    expect(canSubmit(s)).toBe(false)

    // Only reset can escape blocked
    s = resetMutation()
    expect(canSubmit(s)).toBe(true)
  })
})

describe('Idempotency cache lifecycle', () => {
  it('record → check returns cached', () => {
    const key = idempotencyKey('inf', 'create', 'ws-1', contentHash({ a: 1 }))
    const result = mutationSuccess('op-1', { id: 'x' })
    recordOperation(key, result)
    expect(checkIdempotent(key)).not.toBeNull()
  })

  it('clear empties cache', () => {
    const key = idempotencyKey('inf', 'create', 'ws-1', contentHash({ a: 1 }))
    recordOperation(key, mutationSuccess('op-1'))
    clearIdempotencyCache()
    expect(checkIdempotent(key)).toBeNull()
  })

  it('different content = different key = no cache hit', () => {
    const key1 = idempotencyKey('inf', 'create', 'ws-1', contentHash({ a: 1 }))
    const key2 = idempotencyKey('inf', 'create', 'ws-1', contentHash({ a: 2 }))
    recordOperation(key1, mutationSuccess('op-1'))
    expect(checkIdempotent(key2)).toBeNull()
  })
})

describe('End-to-end: mutation service + idempotency + state', () => {
  it('saveInfluencerMutation: first call succeeds, replay detected', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ influencer: { id: 'inf-new' } }), { status: 200 })
    )

    const input = { workspaceId: 'ws-e2e', body: { workspace_id: 'ws-e2e', name: 'Test', coupon_code: 'E2E' }, editingId: null }
    const first = await saveInfluencerMutation(input)
    expect(first.ok).toBe(true)
    if (first.ok) expect(first.idempotent_replay).toBe(false)

    const replay = await saveInfluencerMutation(input)
    expect(replay.ok).toBe(true)
    if (replay.ok) expect(replay.idempotent_replay).toBe(true)
  })

  it('mutation state + service compose correctly for surface gating', async () => {
    let ms = createMutationState()
    expect(canSubmit(ms)).toBe(true)

    ms = startMutation(ms, 'op-1')
    expect(canSubmit(ms)).toBe(false) // surface should disable button

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ influencer: { id: 'inf-x' } }), { status: 200 })
    )

    const result = await saveInfluencerMutation({ workspaceId: 'ws-e2e2', body: { workspace_id: 'ws-e2e2', name: 'X', coupon_code: 'X' }, editingId: null })

    if (result.ok) ms = succeedMutation(ms, result)
    else ms = failMutation(ms, result)

    expect(ms.phase).toBe('succeeded')
    expect(canSubmit(ms)).toBe(true) // surface can re-enable
  })
})

describe('Stack wiring — all layers connected', () => {
  it('mutation-state exists per domain', () => {
    expect(() => read('lib/performance/mutation-state.ts')).not.toThrow()
    expect(() => read('lib/influencers/mutation-state.ts')).not.toThrow()
  })

  it('mutation services exist per domain', () => {
    expect(() => read('lib/performance/mutations.ts')).not.toThrow()
    expect(() => read('lib/influencers/mutations.ts')).not.toThrow()
  })

  it('mutation-response exists for routes', () => {
    expect(() => read('lib/shared/mutation-response.ts')).not.toThrow()
  })

  it('hooks import from domain mutation-state, not shared', () => {
    const perf = read('lib/hooks/usePerformanceDashboard.ts')
    expect(perf).toContain("from '@/lib/performance/mutation-state'")
    expect(perf).not.toContain("from '@/lib/shared/mutation'")

    const inf = read('lib/hooks/useInfluencersOps.ts')
    expect(inf).toContain("from '@/lib/influencers/mutation-state'")
    expect(inf).not.toContain("from '@/lib/shared/mutation'")
  })

  it('mutation services import from domain mutation-state, not shared', () => {
    const perf = read('lib/performance/mutations.ts')
    expect(perf).toContain("from '@/lib/performance/mutation-state'")

    const inf = read('lib/influencers/mutations.ts')
    expect(inf).toContain("from '@/lib/influencers/mutation-state'")
  })

  it('surface imports from domain mutation-state', () => {
    const tab = read('app/(student)/metricas/InfluencersTab.tsx')
    expect(tab).toContain("from '@/lib/influencers/mutation-state'")
  })

  it('5 routes use mutation-response envelope', () => {
    const routes = [
      'app/api/performance/goals/route.ts',
      'app/api/influencers/route.ts',
      'app/api/influencers/create-coupon/route.ts',
      'app/api/influencers/renewals/route.ts',
      'app/api/influencers/sequences/route.ts',
    ]
    for (const r of routes) {
      const src = read(r)
      expect(src).toContain("from '@/lib/shared/mutation-response'")
      expect(src).toContain('mutationOk(opId')
      expect(src).toContain('mutationFail(opId')
    }
  })
})
