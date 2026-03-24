// ═══════════════════════════════════════════════════════════════════════
// lib/performance/mutations.ts
// Mutation services for Performance domain.
// All state-changing operations go through here.
// ═══════════════════════════════════════════════════════════════════════

import { type Block3MutationResult, mutationSuccess, mutationFailure, mutationBlocked, generateOperationId, idempotencyKey, contentHash, checkIdempotent, recordOperation } from '@/lib/performance/mutation-state'
import type { Goals } from './goals'

// ── Save Goals ───────────────────────────────────────────────────────

export type SaveGoalsInput = {
  workspaceId: string
  goals: Goals
  year: number
  month: number
}

export async function saveGoalsMutation(input: SaveGoalsInput): Promise<Block3MutationResult<Goals>> {
  const idemKey = idempotencyKey('performance', 'save_goals', input.workspaceId, contentHash({ ...input.goals, year: input.year, month: input.month }))

  // Check idempotent replay
  const cached = checkIdempotent(idemKey)
  if (cached) return { ...cached, idempotent_replay: true } as Block3MutationResult<Goals>

  const opId = generateOperationId('performance', 'save_goals', input.workspaceId)

  try {
    const res = await fetch('/api/performance/goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspace_id: input.workspaceId,
        ...input.goals,
        year: input.year,
        month: input.month,
      }),
    })

    const json = await res.json()

    if (!res.ok) {
      const result = mutationFailure(opId, {
        code: json.code ?? 'PERF_GOALS_SAVE_FAILED',
        reason_code: json.reason_code ?? 'api_error',
        message: json.message ?? json.error ?? 'Failed to save goals',
        retryable: res.status >= 500,
      })
      recordOperation(idemKey, result)
      return result as Block3MutationResult<Goals>
    }

    const result = mutationSuccess<Goals>(opId, json.goals ?? input.goals)
    recordOperation(idemKey, result)
    return result
  } catch (err) {
    return mutationFailure(opId, {
      code: 'PERF_GOALS_NETWORK_ERROR',
      reason_code: 'network_error',
      message: err instanceof Error ? err.message : 'Network error saving goals',
      retryable: true,
    }) as Block3MutationResult<Goals>
  }
}

// ── Trigger Sync ─────────────────────────────────────────────────────

export type TriggerSyncInput = {
  workspaceId: string
  provider: string
}

export async function triggerSyncMutation(input: TriggerSyncInput): Promise<Block3MutationResult> {
  const opId = generateOperationId('performance', 'trigger_sync', input.workspaceId)

  try {
    const res = await fetch('/api/integrations/' + input.provider + '/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: input.workspaceId }),
    })

    const json = await res.json()

    if (!res.ok) {
      return mutationFailure(opId, {
        code: json.code ?? 'PERF_SYNC_FAILED',
        reason_code: json.reason_code ?? 'sync_error',
        message: json.message ?? json.error ?? 'Sync failed',
        retryable: res.status >= 500,
      })
    }

    return mutationSuccess(opId, json)
  } catch (err) {
    return mutationFailure(opId, {
      code: 'PERF_SYNC_NETWORK_ERROR',
      reason_code: 'network_error',
      message: err instanceof Error ? err.message : 'Network error',
      retryable: true,
    })
  }
}

// ── Blocked wrapper ──────────────────────────────────────────────────

export { mutationBlocked }
