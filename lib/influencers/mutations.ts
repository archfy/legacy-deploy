// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/mutations.ts
// Mutation services for Influencers domain.
// ═══════════════════════════════════════════════════════════════════════

import { type Block3MutationResult, mutationSuccess, mutationFailure, generateOperationId, idempotencyKey, contentHash, checkIdempotent, recordOperation } from '@/lib/influencers/mutation-state'

// ── Create/Update Influencer ─────────────────────────────────────────

export async function saveInfluencerMutation(input: { workspaceId: string; body: Record<string, unknown>; editingId: string | null }): Promise<Block3MutationResult> {
  const action = input.editingId ? 'update_influencer' : 'create_influencer'
  const idemKey = idempotencyKey('influencers', action, input.workspaceId, contentHash(input.body))

  const cached = checkIdempotent(idemKey)
  if (cached) return { ...cached, idempotent_replay: true } as Block3MutationResult

  const opId = generateOperationId('influencers', action, input.workspaceId)

  try {
    const res = await fetch('/api/influencers', {
      method: input.editingId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input.body),
    })
    const json = await res.json()

    if (!res.ok) {
      const result = mutationFailure(opId, { code: json.code ?? 'INF_SAVE_FAILED', reason_code: json.reason_code ?? 'api_error', message: json.message ?? json.error ?? 'Failed to save influencer', retryable: res.status >= 500 })
      recordOperation(idemKey, result)
      return result
    }

    const result = mutationSuccess(opId, json.influencer ?? json)
    recordOperation(idemKey, result)
    return result
  } catch (err) {
    return mutationFailure(opId, { code: 'INF_NETWORK_ERROR', reason_code: 'network_error', message: err instanceof Error ? err.message : 'Network error', retryable: true })
  }
}

// ── Create Coupon ────────────────────────────────────────────────────

export async function createCouponMutation(input: { workspaceId: string; couponCode: string; discountType: string; discountValue: number; maxUses?: number }): Promise<Block3MutationResult> {
  const idemKey = idempotencyKey('influencers', 'create_coupon', input.workspaceId, contentHash({ code: input.couponCode, type: input.discountType, value: input.discountValue }))

  const cached = checkIdempotent(idemKey)
  if (cached) return { ...cached, idempotent_replay: true } as Block3MutationResult

  const opId = generateOperationId('influencers', 'create_coupon', input.workspaceId)

  try {
    const res = await fetch('/api/influencers/create-coupon', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: input.workspaceId, coupon_code: input.couponCode, discount_type: input.discountType, discount_value: input.discountValue, max_uses: input.maxUses }),
    })
    const json = await res.json()

    if (!res.ok) {
      const result = mutationFailure(opId, { code: json.code ?? 'INF_COUPON_FAILED', reason_code: json.reason_code ?? 'coupon_error', message: json.message ?? json.error ?? 'Failed to create coupon', retryable: res.status >= 500 })
      recordOperation(idemKey, result)
      return result
    }

    const result = mutationSuccess(opId, json)
    recordOperation(idemKey, result)
    return result
  } catch (err) {
    return mutationFailure(opId, { code: 'INF_COUPON_NETWORK', reason_code: 'network_error', message: err instanceof Error ? err.message : 'Network error', retryable: true })
  }
}

// ── Save Sequences ───────────────────────────────────────────────────

export async function saveSequencesMutation(input: { workspaceId: string; influencerId: string; sequences: unknown[] }): Promise<Block3MutationResult> {
  const idemKey = idempotencyKey('influencers', 'save_sequences', input.workspaceId, contentHash({ id: input.influencerId, count: input.sequences.length }))

  const cached = checkIdempotent(idemKey)
  if (cached) return { ...cached, idempotent_replay: true } as Block3MutationResult

  const opId = generateOperationId('influencers', 'save_sequences', input.workspaceId)

  try {
    const res = await fetch('/api/influencers/sequences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: input.workspaceId, influencer_id: input.influencerId, sequences: input.sequences }),
    })
    const json = await res.json()

    if (!res.ok) {
      const result = mutationFailure(opId, { code: json.code ?? 'INF_SEQ_FAILED', reason_code: 'sequence_error', message: json.message ?? json.error ?? 'Failed to save sequences', retryable: res.status >= 500 })
      recordOperation(idemKey, result)
      return result
    }

    const result = mutationSuccess(opId, json)
    recordOperation(idemKey, result)
    return result
  } catch (err) {
    return mutationFailure(opId, { code: 'INF_SEQ_NETWORK', reason_code: 'network_error', message: err instanceof Error ? err.message : 'Network error', retryable: true })
  }
}

// ── Save Renewal ─────────────────────────────────────────────────────

export async function saveRenewalMutation(input: { workspaceId: string; body: Record<string, unknown>; isUpdate: boolean }): Promise<Block3MutationResult> {
  const action = input.isUpdate ? 'update_renewal' : 'create_renewal'
  const idemKey = idempotencyKey('influencers', action, input.workspaceId, contentHash(input.body))

  const cached = checkIdempotent(idemKey)
  if (cached) return { ...cached, idempotent_replay: true } as Block3MutationResult

  const opId = generateOperationId('influencers', action, input.workspaceId)

  try {
    const res = await fetch('/api/influencers/renewals', {
      method: input.isUpdate ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: input.workspaceId, ...input.body }),
    })
    const json = await res.json()

    if (!res.ok) {
      const result = mutationFailure(opId, { code: json.code ?? 'INF_RENEWAL_FAILED', reason_code: 'renewal_error', message: json.message ?? json.error ?? 'Failed to save renewal', retryable: res.status >= 500 })
      recordOperation(idemKey, result)
      return result
    }

    const result = mutationSuccess(opId, json)
    recordOperation(idemKey, result)
    return result
  } catch (err) {
    return mutationFailure(opId, { code: 'INF_RENEWAL_NETWORK', reason_code: 'network_error', message: err instanceof Error ? err.message : 'Network error', retryable: true })
  }
}
