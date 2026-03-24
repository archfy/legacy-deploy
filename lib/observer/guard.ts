/* ═══ MÓDULO: ObserverGuard ═══
   ID: M06
   ORIGEM: "falha estrutural 403 observer_read_only_mode para POST/PUT/PATCH/DELETE em contexto observer, server-side enforced"
   DEPENDE DE: M03 (ObserverContext), M08 (ObserverAudit)
   RECEBE: HTTP method, route path, ObserverContext
   EXPÕE: guardObserverMutation, isWriteMethod, OBSERVER_BLOCKED_RESPONSE
   ESTADO: none (pure guard logic)
   BINDINGS CONTRATUAIS: bloqueio_de_mutação, read_only, auditoria_interna
═══ */

import { NextResponse } from 'next/server'
import type { ObserverContext } from './context'
import { emitAuditEntry } from './audit'

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/**
 * Blocked response for observer mode mutations.
 * 403 Forbidden with explicit error code.
 */
export const OBSERVER_BLOCKED_RESPONSE = NextResponse.json(
  {
    error: 'observer_read_only_mode',
    message: 'Write operations are blocked in observer mode',
  },
  { status: 403 },
)

/**
 * Check if an HTTP method is a write method.
 */
export function isWriteMethod(method: string): boolean {
  return WRITE_METHODS.has(method.toUpperCase())
}

/**
 * Guard: block mutations in observer mode.
 * Returns a 403 response if the request is a write operation in observer context.
 * Returns null if the request is allowed (read operation).
 *
 * MUST be called in middleware for all API routes when observer context is active.
 * This is the SERVER-SIDE enforcement — UI hiding alone is NOT sufficient.
 */
export async function guardObserverMutation(params: {
  ctx: ObserverContext
  method: string
  pathname: string
}): Promise<NextResponse | null> {
  const { ctx, method, pathname } = params

  if (isWriteMethod(method)) {
    // Emit audit entry for blocked mutation
    await emitAuditEntry({
      ctx,
      routeAccessed: pathname,
      httpMethod: method,
      mutationBlocked: true,
      reason: 'observer_read_only_mode',
    })

    return NextResponse.json(
      {
        error: 'observer_read_only_mode',
        message: 'Write operations are blocked in observer mode',
      },
      { status: 403 },
    )
  }

  // Read operation — emit audit and allow
  await emitAuditEntry({
    ctx,
    routeAccessed: pathname,
    httpMethod: method,
    mutationBlocked: false,
  })

  return null // allowed
}

/**
 * Check if a specific route should be exempt from observer blocking.
 * Only observer management routes themselves are exempt.
 */
export function isObserverManagementRoute(pathname: string): boolean {
  return pathname.startsWith('/api/admin/observer/')
}
