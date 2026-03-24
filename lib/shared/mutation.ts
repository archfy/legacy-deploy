// ═══════════════════════════════════════════════════════════════════════
// lib/shared/mutation.ts
// Formal mutation state model + envelope + idempotency for Bloco 3.
// Shared between Performance and Influencers domains.
// ═══════════════════════════════════════════════════════════════════════

// ── G3F3-01: Mutation State Model ────────────────────────────────────

export type MutationPhase =
  | 'idle'
  | 'submitting'
  | 'succeeded'
  | 'failed'
  | 'rolled_back'
  | 'blocked'
  | 'retryable_failure'

export type MutationState<T = unknown> = {
  phase: MutationPhase
  operationId: string | null
  startedAt: number | null
  completedAt: number | null
  result: Block3MutationResult<T> | null
  /** Number of attempts for the current operation */
  attempts: number
}

export function createMutationState<T = unknown>(): MutationState<T> {
  return { phase: 'idle', operationId: null, startedAt: null, completedAt: null, result: null, attempts: 0 }
}

export function startMutation<T>(state: MutationState<T>, operationId: string): MutationState<T> {
  if (state.phase === 'submitting' || state.phase === 'blocked') return { ...state, phase: 'blocked' } // double submit → blocked
  return { phase: 'submitting', operationId, startedAt: Date.now(), completedAt: null, result: null, attempts: state.operationId === operationId ? state.attempts + 1 : 1 }
}

export function succeedMutation<T>(state: MutationState<T>, result: Block3MutationResult<T>): MutationState<T> {
  return { ...state, phase: 'succeeded', completedAt: Date.now(), result }
}

export function failMutation<T>(state: MutationState<T>, result: Block3MutationResult<T>): MutationState<T> {
  const phase: MutationPhase = result.ok === false && result.retryable ? 'retryable_failure' : 'failed'
  return { ...state, phase, completedAt: Date.now(), result }
}

export function rollbackMutation<T>(state: MutationState<T>): MutationState<T> {
  return { ...state, phase: 'rolled_back', completedAt: Date.now() }
}

export function resetMutation<T>(): MutationState<T> {
  return createMutationState<T>()
}

/** Can the user submit right now? */
export function canSubmit(state: MutationState): boolean {
  return state.phase === 'idle' || state.phase === 'succeeded' || state.phase === 'failed' || state.phase === 'rolled_back' || state.phase === 'retryable_failure'
}

// ── G3F3-04: Safe Mutation Envelope ──────────────────────────────────

export type Block3MutationResult<T = unknown> =
  | {
      ok: true
      operation_id: string
      idempotent_replay: boolean
      state: 'succeeded'
      data?: T
      warnings?: string[]
    }
  | {
      ok: false
      operation_id: string
      state: 'failed' | 'blocked' | 'retryable_failure'
      code: string
      reason_code: string
      message: string
      retryable: boolean
      rolled_back: boolean
    }

export function mutationSuccess<T>(operationId: string, data?: T, opts?: { replay?: boolean; warnings?: string[] }): Block3MutationResult<T> {
  return { ok: true, operation_id: operationId, idempotent_replay: opts?.replay ?? false, state: 'succeeded', data, warnings: opts?.warnings }
}

export function mutationFailure(operationId: string, opts: { code: string; reason_code: string; message: string; retryable?: boolean; rolled_back?: boolean }): Block3MutationResult {
  return { ok: false, operation_id: operationId, state: opts.retryable ? 'retryable_failure' : 'failed', code: opts.code, reason_code: opts.reason_code, message: opts.message, retryable: opts.retryable ?? false, rolled_back: opts.rolled_back ?? false }
}

export function mutationBlocked(operationId: string, reason: string): Block3MutationResult {
  return { ok: false, operation_id: operationId, state: 'blocked', code: 'MUTATION_BLOCKED', reason_code: 'operation_in_flight', message: reason, retryable: false, rolled_back: false }
}

// ── G3F3-02: Idempotency Keys ────────────────────────────────────────

/** Generate a unique operation key: domain:action:workspace:timestamp+random */
export function generateOperationId(domain: 'performance' | 'influencers', action: string, workspaceId: string): string {
  const ts = Date.now().toString(36)
  const rand = Math.random().toString(36).slice(2, 8)
  return `${domain}:${action}:${workspaceId.slice(0, 8)}:${ts}${rand}`
}

/** In-memory idempotency cache (per-session). Maps operationKey → result. */
const recentOps = new Map<string, { result: Block3MutationResult; expiresAt: number }>()
const IDEMPOTENCY_TTL_MS = 60_000 // 60 seconds

/** Create a content-based idempotency key for an action */
export function idempotencyKey(domain: string, action: string, workspaceId: string, contentHash: string): string {
  return `${domain}:${action}:${workspaceId}:${contentHash}`
}

/** Simple content hash from JSON-serializable data */
export function contentHash(data: unknown): string {
  const str = JSON.stringify(data, Object.keys(data as Record<string, unknown>).sort())
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0
  }
  return Math.abs(hash).toString(36)
}

/** Check if an operation was recently completed (returns cached result or null) */
export function checkIdempotent(key: string): Block3MutationResult | null {
  const entry = recentOps.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) { recentOps.delete(key); return null }
  return entry.result
}

/** Record a completed operation for idempotency */
export function recordOperation(key: string, result: Block3MutationResult): void {
  // Garbage collect expired entries
  if (recentOps.size > 100) {
    const now = Date.now()
    for (const [k, v] of recentOps) { if (now > v.expiresAt) recentOps.delete(k) }
  }
  recentOps.set(key, { result, expiresAt: Date.now() + IDEMPOTENCY_TTL_MS })
}

/** Clear the idempotency cache (for testing) */
export function clearIdempotencyCache(): void {
  recentOps.clear()
}
