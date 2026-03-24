/* ═══ MÓDULO: ObserverAudit ═══
   ID: M08
   ORIGEM: "registrar trilha de auditoria interna da plataforma" + OBS₄ observer_audit_log spec
   DEPENDE DE: M02 (ObserverSession), M03 (ObserverContext)
   RECEBE: ObserverContext, route info, resource info, mutation_blocked flag
   EXPÕE: emitAuditEntry, queryAuditLog, AuditEntry type
   ESTADO: observer_audit_log table rows
   BINDINGS CONTRATUAIS: auditoria_interna
═══ */

import { createAdminClient } from '@/lib/supabase/admin'
import type { ObserverContext } from './context'

export type AuditEntry = {
  id: string
  session_id: string
  actor_user_id: string
  target_workspace_id: string
  view_profile: string
  route_accessed: string
  http_method: string
  resource_type: string | null
  resource_id: string | null
  mutation_blocked: boolean
  reason: string | null
  duration_ms: number | null
  timestamp: string
}

const AUDIT_SELECT = 'id, session_id, actor_user_id, target_workspace_id, view_profile, route_accessed, http_method, resource_type, resource_id, mutation_blocked, reason, duration_ms, timestamp'

/**
 * Emit an audit log entry for an observer action.
 * Called by the observer guard on every request in observer mode.
 * This is internal platform audit — invisible to the tenant.
 */
export async function emitAuditEntry(params: {
  ctx: ObserverContext
  routeAccessed: string
  httpMethod: string
  resourceType?: string
  resourceId?: string
  mutationBlocked?: boolean
  reason?: string
  durationMs?: number
}): Promise<void> {
  const db = createAdminClient()

  await db.from('observer_audit_log').insert({
    session_id: params.ctx.session.id,
    actor_user_id: params.ctx.session.root_owner_user_id,
    target_workspace_id: params.ctx.target_workspace_id,
    view_profile: params.ctx.view_profile,
    route_accessed: params.routeAccessed,
    http_method: params.httpMethod,
    resource_type: params.resourceType ?? null,
    resource_id: params.resourceId ?? null,
    mutation_blocked: params.mutationBlocked ?? false,
    reason: params.reason ?? null,
    duration_ms: params.durationMs ?? null,
  })
}

/**
 * Query audit log entries for a session or workspace.
 */
export async function queryAuditLog(params: {
  sessionId?: string
  targetWorkspaceId?: string
  limit?: number
}): Promise<AuditEntry[]> {
  const db = createAdminClient()

  let query = db
    .from('observer_audit_log')
    .select(AUDIT_SELECT)
    .order('timestamp', { ascending: false })
    .limit(params.limit ?? 100)

  if (params.sessionId) {
    query = query.eq('session_id', params.sessionId)
  }
  if (params.targetWorkspaceId) {
    query = query.eq('target_workspace_id', params.targetWorkspaceId)
  }

  const { data } = await query
  return (data as AuditEntry[]) ?? []
}
