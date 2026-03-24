// ═══════════════════════════════════════════════════════════════════════
// lib/performance/mutation-state.ts
// Performance-domain mutation state — re-exports core + domain specifics.
// All Performance consumers import from here, not from shared/mutation.
// ═══════════════════════════════════════════════════════════════════════

// ── Re-export core mutation primitives ───────────────────────────────
export {
  type MutationPhase,
  type MutationState,
  type Block3MutationResult,
  createMutationState,
  startMutation,
  succeedMutation,
  failMutation,
  rollbackMutation,
  resetMutation,
  canSubmit,
  mutationSuccess,
  mutationFailure,
  mutationBlocked,
  generateOperationId,
  idempotencyKey,
  contentHash,
  checkIdempotent,
  recordOperation,
  clearIdempotencyCache,
} from '@/lib/shared/mutation'

// ── Performance-specific mutation types ──────────────────────────────

import type { Goals } from './goals'
import { type MutationState, createMutationState } from '@/lib/shared/mutation'

export type PerfMutationName = 'save_goals' | 'trigger_sync' | 'generate_report'

export type PerfMutationContext = {
  goals: MutationState<Goals>
}

export function createPerfMutationContext(): PerfMutationContext {
  return {
    goals: createMutationState<Goals>(),
  }
}
