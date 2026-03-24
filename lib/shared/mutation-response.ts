// ═══════════════════════════════════════════════════════════════════════
// lib/shared/mutation-response.ts
// Server-side mutation envelope for API routes.
// Wraps all mutation responses in Block3MutationResult format.
// ═══════════════════════════════════════════════════════════════════════

import { NextResponse } from 'next/server'

export type MutationEnvelope<T = unknown> = {
  ok: true
  operation_id: string
  idempotent_replay: boolean
  state: 'succeeded'
  data?: T
  warnings?: string[]
} | {
  ok: false
  operation_id: string
  state: 'failed' | 'blocked' | 'retryable_failure'
  code: string
  reason_code: string
  message: string
  retryable: boolean
  rolled_back: boolean
}

/** Generate a server-side operation ID */
export function serverOperationId(domain: string, action: string): string {
  const ts = Date.now().toString(36)
  const rand = Math.random().toString(36).slice(2, 8)
  return `${domain}:${action}:${ts}${rand}`
}

/** Extract client-provided operation_id from body, or generate one */
export function resolveOperationId(body: Record<string, unknown>, domain: string, action: string): string {
  if (typeof body.operation_id === 'string' && body.operation_id.length > 0) return body.operation_id
  return serverOperationId(domain, action)
}

/** Success envelope */
export function mutationOk<T>(operationId: string, data?: T, opts?: { replay?: boolean; warnings?: string[] }): NextResponse {
  const envelope: MutationEnvelope<T> = {
    ok: true,
    operation_id: operationId,
    idempotent_replay: opts?.replay ?? false,
    state: 'succeeded',
    data,
    warnings: opts?.warnings,
  }
  return NextResponse.json(envelope)
}

/** Failure envelope */
export function mutationFail(operationId: string, status: number, opts: {
  code: string
  reason_code: string
  message: string
  retryable?: boolean
  rolled_back?: boolean
}): NextResponse {
  const envelope: MutationEnvelope = {
    ok: false,
    operation_id: operationId,
    state: opts.retryable ? 'retryable_failure' : 'failed',
    code: opts.code,
    reason_code: opts.reason_code,
    message: opts.message,
    retryable: opts.retryable ?? false,
    rolled_back: opts.rolled_back ?? false,
  }
  return NextResponse.json(envelope, { status })
}

/** Blocked envelope (duplicate submit / operation in flight) */
export function mutationBlocked(operationId: string, reason: string): NextResponse {
  const envelope: MutationEnvelope = {
    ok: false,
    operation_id: operationId,
    state: 'blocked',
    code: 'MUTATION_BLOCKED',
    reason_code: 'operation_in_flight',
    message: reason,
    retryable: false,
    rolled_back: false,
  }
  return NextResponse.json(envelope, { status: 409 })
}
