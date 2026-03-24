// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/mutation-state.ts
// Influencers-domain mutation state — re-exports core + domain specifics.
// All Influencers consumers import from here, not from shared/mutation.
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

// ── Influencers-specific mutation types ──────────────────────────────

import { type MutationState, createMutationState } from '@/lib/shared/mutation'

export type InfMutationName =
  | 'create_influencer'
  | 'update_influencer'
  | 'delete_influencer'
  | 'create_coupon'
  | 'save_sequences'
  | 'create_renewal'
  | 'update_renewal'

export type InfMutationContext = {
  save: MutationState
  coupon: MutationState
  renewal: MutationState
  sequences: MutationState
}

export function createInfMutationContext(): InfMutationContext {
  return {
    save: createMutationState(),
    coupon: createMutationState(),
    renewal: createMutationState(),
    sequences: createMutationState(),
  }
}
