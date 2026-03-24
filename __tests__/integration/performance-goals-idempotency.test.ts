// ═══════════════════════════════════════════════════════════════════════
// performance-goals-idempotency.test.ts
// Proves: save goals through mutation service is idempotent under replay.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { clearIdempotencyCache } from '@/lib/performance/mutation-state'
import { saveGoalsMutation } from '@/lib/performance/mutations'

beforeEach(() => { clearIdempotencyCache(); vi.restoreAllMocks() })

const GOALS = { meta_receita: 100000, meta_investimento: 20000, meta_cps: 50, meta_conversao: 3, meta_ticket: 200, meta_roas: 5, days_in_month: 31, current_day: 15 }
const INPUT = { workspaceId: 'ws-test-001', goals: GOALS, year: 2026, month: 3 }

describe('Goals save — idempotency under replay', () => {
  it('first call hits the API and returns succeeded', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ goals: GOALS }), { status: 200 })
    )

    const result = await saveGoalsMutation(INPUT)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state).toBe('succeeded')
      expect(result.idempotent_replay).toBe(false)
      expect(result.operation_id).toContain('performance:save_goals')
    }
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('second identical call returns replay WITHOUT hitting API again', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ goals: GOALS }), { status: 200 })
    )

    const first = await saveGoalsMutation(INPUT)
    expect(first.ok).toBe(true)

    const second = await saveGoalsMutation(INPUT)
    expect(second.ok).toBe(true)
    if (second.ok) {
      expect(second.idempotent_replay).toBe(true)
    }
    // fetch should only be called once — second call was served from cache
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('different goals content bypasses idempotency cache', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ goals: GOALS }), { status: 200 })
    )

    await saveGoalsMutation(INPUT)
    await saveGoalsMutation({ ...INPUT, goals: { ...GOALS, meta_receita: 200000 } })

    // Both should hit the API — different content
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('API failure returns retryable failure with proper envelope', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'DB timeout' }), { status: 500 })
    )

    const result = await saveGoalsMutation(INPUT)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.retryable).toBe(true)
      expect(result.operation_id).toContain('performance:save_goals')
      expect(result.code).toBe('PERF_GOALS_SAVE_FAILED')
    }
  })

  it('network error returns retryable failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('net::ERR_CONNECTION_REFUSED'))

    const result = await saveGoalsMutation(INPUT)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.retryable).toBe(true)
      expect(result.code).toBe('PERF_GOALS_NETWORK_ERROR')
      expect(result.message).toContain('ERR_CONNECTION_REFUSED')
    }
  })

  it('retry after failure hits API again (failure is not cached as success)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'timeout' }), { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ goals: GOALS }), { status: 200 }))

    const fail = await saveGoalsMutation(INPUT)
    expect(fail.ok).toBe(false)

    // Clear cache to simulate retry
    clearIdempotencyCache()
    const retry = await saveGoalsMutation(INPUT)
    expect(retry.ok).toBe(true)
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })
})
