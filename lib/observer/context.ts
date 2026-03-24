/* ═══ MÓDULO: ObserverContext ═══
   ID: M03
   ORIGEM: "actor_type=root_observer, access_mode=observer, target_workspace_id, read_only=true resolvidos por middleware/proxy"
   DEPENDE DE: M01 (Identidade Soberana), M02 (ObserverSession), M04 (ObserverPermissions)
   RECEBE: user (from auth), request headers
   EXPÕE: resolveObserverContext, ObserverContext type, isObserverContext
   ESTADO: resolved per-request from active observer_session
   BINDINGS CONTRATUAIS: identidade_soberana, observer_session, read_only, invisibilidade
═══ */

import { getActiveSession, type ObserverSession, type ViewProfile } from './session'
import { resolveObserverPermissions } from './permissions'
import { isSuperAdminEmail } from '@/lib/super-admin'
import type { PermissionsMap } from '@/lib/permissions'

export type ObserverContext = {
  active: true
  actor_type: 'root_observer'
  access_mode: 'observer'
  read_only: true
  session: ObserverSession
  target_workspace_id: string
  view_profile: ViewProfile
  projected_permissions: PermissionsMap
}

export type NoObserverContext = {
  active: false
}

export type ObserverContextResult = ObserverContext | NoObserverContext

/**
 * Resolve observer context for the current request.
 * Returns active context if the user is the root owner with an active observer session.
 * Returns inactive context otherwise.
 *
 * This function does NOT create membership, does NOT alter identity,
 * and does NOT make the observer visible to the tenant.
 */
export async function resolveObserverContext(
  userId: string,
  email: string | null,
  targetWorkspaceId?: string,
): Promise<ObserverContextResult> {
  // Only the root owner can have an observer context
  if (!isSuperAdminEmail(email)) {
    return { active: false }
  }

  const session = await getActiveSession(userId, targetWorkspaceId)
  if (!session) {
    return { active: false }
  }

  return {
    active: true,
    actor_type: 'root_observer',
    access_mode: 'observer',
    read_only: true,
    session,
    target_workspace_id: session.target_workspace_id,
    view_profile: session.view_profile as ViewProfile,
    projected_permissions: resolveObserverPermissions(session.view_profile as ViewProfile),
  }
}

/**
 * Type guard: check if a context result is an active observer context.
 */
export function isObserverContext(ctx: ObserverContextResult): ctx is ObserverContext {
  return ctx.active === true
}
