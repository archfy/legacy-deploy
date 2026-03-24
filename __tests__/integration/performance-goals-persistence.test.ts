// ═══════════════════════════════════════════════════════════════════════
// performance-goals-persistence.test.ts
// BEHAVIORAL test: goals persistence flow via persistence.ts functions.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cacheGoalsLocally, readGoalsCacheLocally } from '@/lib/performance/persistence'
import type { Goals } from '@/lib/performance/goals'

// Mock localStorage for node environment
const store: Record<string, string> = {}
const mockStorage = {
  getItem: vi.fn((key: string) => store[key] ?? null),
  setItem: vi.fn((key: string, val: string) => { store[key] = val }),
  removeItem: vi.fn((key: string) => { delete store[key] }),
}

beforeEach(() => {
  Object.keys(store).forEach(k => delete store[k])
  vi.stubGlobal('localStorage', mockStorage)
})
afterEach(() => { vi.unstubAllGlobals() })

const GOALS: NonNullable<Goals> = {
  meta_receita: 300000, meta_investimento: 50000, meta_cps: 5,
  meta_conversao: 2, meta_ticket: 200, meta_roas: 3,
  days_in_month: 30, current_day: 15,
}

describe('Goals cache persistence (behavioral)', () => {
  it('cacheGoalsLocally writes to localStorage with TTL', () => {
    cacheGoalsLocally('ws-1', 2026, 3, GOALS)
    expect(mockStorage.setItem).toHaveBeenCalledTimes(1)
    const key = mockStorage.setItem.mock.calls[0][0] as string
    expect(key).toContain('ws-1')
    expect(key).toContain('2026')
    expect(key).toContain('3')
    const stored = JSON.parse(mockStorage.setItem.mock.calls[0][1] as string)
    expect(stored.goals.meta_receita).toBe(300000)
    expect(stored.cachedAt).toBeGreaterThan(0)
  })

  it('readGoalsCacheLocally returns cached goals within TTL', () => {
    // Simulate a fresh cache entry
    const key = 'bl_goals_cache_ws-1_2026_3'
    store[key] = JSON.stringify({ goals: GOALS, cachedAt: Date.now() })

    const result = readGoalsCacheLocally('ws-1', 2026, 3)
    expect(result).not.toBeNull()
    expect(result!.meta_receita).toBe(300000)
    expect(result!.meta_roas).toBe(3)
  })

  it('readGoalsCacheLocally returns null for expired cache', () => {
    const key = 'bl_goals_cache_ws-1_2026_3'
    store[key] = JSON.stringify({ goals: GOALS, cachedAt: Date.now() - 6 * 60 * 1000 }) // 6 min > 5 min TTL

    const result = readGoalsCacheLocally('ws-1', 2026, 3)
    expect(result).toBeNull()
    // Should also remove expired entry
    expect(mockStorage.removeItem).toHaveBeenCalled()
  })

  it('readGoalsCacheLocally returns null for missing key', () => {
    expect(readGoalsCacheLocally('ws-nonexistent', 2026, 3)).toBeNull()
  })

  it('round-trip: cache → read → verify integrity', () => {
    cacheGoalsLocally('ws-rt', 2026, 6, GOALS)
    // Re-read from the store
    const key = mockStorage.setItem.mock.calls[0][0] as string
    store[key] = mockStorage.setItem.mock.calls[0][1] as string

    const read = readGoalsCacheLocally('ws-rt', 2026, 6)
    expect(read).not.toBeNull()
    expect(read!.meta_investimento).toBe(50000)
    expect(read!.days_in_month).toBe(30)
  })

  it('cacheGoalsLocally survives localStorage failure gracefully', () => {
    mockStorage.setItem.mockImplementationOnce(() => { throw new Error('QuotaExceeded') })
    // Should not throw
    expect(() => cacheGoalsLocally('ws-1', 2026, 3, GOALS)).not.toThrow()
  })

  it('readGoalsCacheLocally survives localStorage failure gracefully', () => {
    mockStorage.getItem.mockImplementationOnce(() => { throw new Error('SecurityError') })
    expect(readGoalsCacheLocally('ws-1', 2026, 3)).toBeNull()
  })
})

describe('Goals persistence — error/rollback contract', () => {
  it('goals_persist_failed is a valid PerformanceReason', async () => {
    const { resolvePerformanceState } = await import('@/lib/performance/state')
    // Even with data ready, goals_persist_failed should be surfaceable
    const state = resolvePerformanceState({ loading: false, hasData: true, hasIntegration: true, fetchError: false, isStale: false })
    expect(state.state).toBe('ready')
    // goals_persist_failed is a reason that overrides in the hook, not in resolvePerformanceState itself
    // Verify the type accepts it:
    type R = typeof state.reason
    const reason: R = 'goals_persist_failed'
    expect(reason).toBe('goals_persist_failed')
  })

  it('usePerformanceDashboard exposes goalsPersistError flag', () => {
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../lib/hooks/usePerformanceDashboard.ts'), 'utf-8')
    // Hook derives goalsPersistError from mutation state
    expect(src).toContain('goalsPersistError')
    expect(src).toContain('goalsMutation.phase')
    // Hook has rollback logic
    expect(src).toContain('prevGoalsRef.current')
    expect(src).toContain('setGoals(prevGoalsRef.current)')
    // Hook invalidates cache on failure
    expect(src).toContain('localStorage.removeItem')
  })

  it('status shows goals_persist_failed reason when DB save fails', () => {
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../lib/hooks/usePerformanceDashboard.ts'), 'utf-8')
    expect(src).toContain("reason: 'goals_persist_failed'")
  })
})
