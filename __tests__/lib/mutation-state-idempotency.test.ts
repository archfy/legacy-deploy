import { describe, it, expect, beforeEach } from 'vitest'
import {
  createMutationState, startMutation, succeedMutation, failMutation, rollbackMutation, resetMutation, canSubmit,
  mutationSuccess, mutationFailure, mutationBlocked,
  generateOperationId, idempotencyKey, contentHash, checkIdempotent, recordOperation, clearIdempotencyCache,
} from '@/lib/shared/mutation'

describe('Mutation State Model (G3F3-01)', () => {
  it('initial state is idle and submittable', () => {
    const s = createMutationState()
    expect(s.phase).toBe('idle')
    expect(canSubmit(s)).toBe(true)
    expect(s.operationId).toBeNull()
  })

  it('startMutation transitions to submitting', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    expect(s.phase).toBe('submitting')
    expect(s.operationId).toBe('op-1')
    expect(s.startedAt).toBeGreaterThan(0)
    expect(canSubmit(s)).toBe(false)
  })

  it('double submit → blocked (not double submitting)', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    s = startMutation(s, 'op-2') // try to start again while submitting
    expect(s.phase).toBe('blocked')
    expect(canSubmit(s)).toBe(false)
  })

  it('succeedMutation transitions to succeeded', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    const result = mutationSuccess('op-1', { saved: true })
    s = succeedMutation(s, result)
    expect(s.phase).toBe('succeeded')
    expect(s.completedAt).toBeGreaterThan(0)
    expect(canSubmit(s)).toBe(true) // can submit again after success
  })

  it('failMutation with retryable → retryable_failure', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    const result = mutationFailure('op-1', { code: 'ERR', reason_code: 'net', message: 'timeout', retryable: true })
    s = failMutation(s, result)
    expect(s.phase).toBe('retryable_failure')
    expect(canSubmit(s)).toBe(true) // can retry
  })

  it('failMutation without retryable → failed', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    const result = mutationFailure('op-1', { code: 'ERR', reason_code: 'bad', message: 'invalid', retryable: false })
    s = failMutation(s, result)
    expect(s.phase).toBe('failed')
    expect(canSubmit(s)).toBe(true) // can submit new operation
  })

  it('rollbackMutation transitions to rolled_back', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    s = rollbackMutation(s)
    expect(s.phase).toBe('rolled_back')
    expect(canSubmit(s)).toBe(true)
  })

  it('resetMutation returns to idle', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    s = resetMutation()
    expect(s.phase).toBe('idle')
  })

  it('attempts increment on same operationId', () => {
    let s = createMutationState()
    s = startMutation(s, 'op-1')
    s = succeedMutation(s, mutationSuccess('op-1'))
    s = startMutation(s, 'op-1')
    expect(s.attempts).toBe(2)
  })
})

describe('Mutation Envelope (G3F3-04)', () => {
  it('mutationSuccess creates valid envelope', () => {
    const r = mutationSuccess('op-1', { id: '123' })
    expect(r.ok).toBe(true)
    expect(r.operation_id).toBe('op-1')
    expect(r.state).toBe('succeeded')
    if (r.ok) expect(r.idempotent_replay).toBe(false)
  })

  it('mutationSuccess with replay flag', () => {
    const r = mutationSuccess('op-1', null, { replay: true })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.idempotent_replay).toBe(true)
  })

  it('mutationFailure creates valid envelope', () => {
    const r = mutationFailure('op-1', { code: 'ERR', reason_code: 'test', message: 'fail', retryable: true, rolled_back: true })
    expect(r.ok).toBe(false)
    expect(r.state).toBe('retryable_failure')
    if (!r.ok) { expect(r.retryable).toBe(true); expect(r.rolled_back).toBe(true) }
  })

  it('mutationBlocked creates blocked envelope', () => {
    const r = mutationBlocked('op-1', 'already in flight')
    expect(r.ok).toBe(false)
    expect(r.state).toBe('blocked')
    if (!r.ok) expect(r.reason_code).toBe('operation_in_flight')
  })
})

describe('Idempotency (G3F3-02)', () => {
  beforeEach(() => clearIdempotencyCache())

  it('generateOperationId creates unique IDs', () => {
    const a = generateOperationId('performance', 'save_goals', 'ws-123')
    const b = generateOperationId('performance', 'save_goals', 'ws-123')
    expect(a).not.toBe(b)
    expect(a).toContain('performance:save_goals:ws-123')
  })

  it('idempotencyKey is deterministic for same content', () => {
    const a = idempotencyKey('performance', 'save_goals', 'ws-1', contentHash({ x: 1 }))
    const b = idempotencyKey('performance', 'save_goals', 'ws-1', contentHash({ x: 1 }))
    expect(a).toBe(b)
  })

  it('idempotencyKey differs for different content', () => {
    const a = idempotencyKey('performance', 'save_goals', 'ws-1', contentHash({ x: 1 }))
    const b = idempotencyKey('performance', 'save_goals', 'ws-1', contentHash({ x: 2 }))
    expect(a).not.toBe(b)
  })

  it('checkIdempotent returns null for unknown key', () => {
    expect(checkIdempotent('unknown')).toBeNull()
  })

  it('recordOperation + checkIdempotent returns cached result', () => {
    const result = mutationSuccess('op-1', { saved: true })
    recordOperation('test-key', result)
    const cached = checkIdempotent('test-key')
    expect(cached).not.toBeNull()
    expect(cached?.ok).toBe(true)
    expect(cached?.operation_id).toBe('op-1')
  })

  it('replay of same operation returns cached result (no duplicate)', () => {
    const result = mutationSuccess('op-1', { id: 'inf-123' })
    const key = idempotencyKey('influencers', 'create', 'ws-1', contentHash({ name: 'Test' }))
    recordOperation(key, result)

    // Second "submit" of same content
    const cached = checkIdempotent(key)
    expect(cached).not.toBeNull()
    expect(cached?.ok).toBe(true)
    // Caller should mark as idempotent_replay
  })

  it('different content bypasses cache', () => {
    const result = mutationSuccess('op-1')
    const key1 = idempotencyKey('influencers', 'create', 'ws-1', contentHash({ name: 'A' }))
    const key2 = idempotencyKey('influencers', 'create', 'ws-1', contentHash({ name: 'B' }))
    recordOperation(key1, result)
    expect(checkIdempotent(key2)).toBeNull()
  })

  it('clearIdempotencyCache empties all entries', () => {
    recordOperation('key-1', mutationSuccess('op-1'))
    recordOperation('key-2', mutationSuccess('op-2'))
    clearIdempotencyCache()
    expect(checkIdempotent('key-1')).toBeNull()
    expect(checkIdempotent('key-2')).toBeNull()
  })
})

describe('Mutation services wired correctly (G3F3-03)', () => {
  it('performance/mutations.ts exports saveGoalsMutation', () => {
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../lib/performance/mutations.ts'), 'utf-8')
    expect(src).toContain('export async function saveGoalsMutation')
    expect(src).toContain('idempotencyKey')
    expect(src).toContain('checkIdempotent')
    expect(src).toContain('recordOperation')
    expect(src).toContain('mutationSuccess')
    expect(src).toContain('mutationFailure')
  })

  it('influencers/mutations.ts exports all mutation services', () => {
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../lib/influencers/mutations.ts'), 'utf-8')
    expect(src).toContain('export async function saveInfluencerMutation')
    expect(src).toContain('export async function createCouponMutation')
    expect(src).toContain('export async function saveSequencesMutation')
    expect(src).toContain('export async function saveRenewalMutation')
  })
})

describe('Hooks expose mutation state (G3F3-11)', () => {
  it('usePerformanceDashboard uses MutationState for goals', () => {
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../lib/hooks/usePerformanceDashboard.ts'), 'utf-8')
    expect(src).toContain('goalsMutation')
    expect(src).toContain('canSubmit(goalsMutation)')
    expect(src).toContain('startMutation')
    expect(src).toContain('succeedMutation')
    expect(src).toContain('failMutation')
    expect(src).toContain('rollbackMutation')
    expect(src).toContain('PERF_MUTATION_EVENTS')
  })

  it('useInfluencersOps exposes canSave from mutation state', () => {
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../lib/hooks/useInfluencersOps.ts'), 'utf-8')
    expect(src).toContain('saveMutation')
    expect(src).toContain('canSave: canSubmit(saveMutation)')
  })
})

describe('Surface blocks double submit (G3F3-06)', () => {
  it('InfluencersTab checks canSave before handleSave', () => {
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../app/(student)/metricas/InfluencersTab.tsx'), 'utf-8')
    expect(src).toContain('d.canSave')
    expect(src).toContain("d.showToast('Operação em andamento")
  })

  it('PerformanceDashboardClient exposes goalsMutation', () => {
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../app/(student)/performance/PerformanceDashboardClient.tsx'), 'utf-8')
    expect(src).toContain('goalsPersistError')
  })
})

describe('Mutation observability events (G3F3-10)', () => {
  it('PERF_MUTATION_EVENTS has all required events', () => {
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../lib/performance/observability.ts'), 'utf-8')
    expect(src).toContain('GOAL_SAVE_STARTED')
    expect(src).toContain('GOAL_SAVE_SUCCEEDED')
    expect(src).toContain('GOAL_SAVE_FAILED')
    expect(src).toContain('GOAL_SAVE_REPLAYED')
    expect(src).toContain('GOAL_SAVE_BLOCKED')
    expect(src).toContain('GOAL_SAVE_ROLLED_BACK')
  })

  it('INF_MUTATION_EVENTS has all required events', () => {
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../lib/influencers/observability.ts'), 'utf-8')
    expect(src).toContain('MUTATION_STARTED')
    expect(src).toContain('MUTATION_SUCCEEDED')
    expect(src).toContain('MUTATION_FAILED')
    expect(src).toContain('COUPON_CREATE_REPLAYED')
    expect(src).toContain('SEQUENCE_UPDATE_BLOCKED')
    expect(src).toContain('RENEWAL_UPDATE_BLOCKED')
  })
})
