/* ═══ MÓDULO: ObserverSession ═══
   ID: M02
   ORIGEM: "abrir observer_session paralela sobre qualquer tenant" + OBS₄
   DEPENDE DE: M01 (Identidade Soberana)
   RECEBE: root_owner_user_id, target_workspace_id, view_profile, reason, ip, user_agent
   EXPÕE: createObserverSession, getActiveSession, revokeSession, revokeAllSessions, isSessionActive
   ESTADO: observer_sessions table rows
   BINDINGS CONTRATUAIS: identidade_soberana, observer_session, read_only
═══ */

import { createAdminClient } from '@/lib/supabase/admin'
import { isSuperAdminEmail } from '@/lib/super-admin'

export type ViewProfile = 'owner' | 'manager' | 'collaborator' | 'mentee' | 'custom'

export type ObserverSession = {
  id: string
  root_owner_user_id: string
  target_workspace_id: string
  view_profile: ViewProfile
  mode: 'read_only'
  reason: string | null
  ip: string | null
  user_agent: string | null
  created_at: string
  expires_at: string
  revoked_at: string | null
}

const SESSION_DURATION_HOURS = 4
const SESSION_SELECT = 'id, root_owner_user_id, target_workspace_id, view_profile, mode, reason, ip, user_agent, created_at, expires_at, revoked_at'

/**
 * Verify the caller is the root owner (super admin).
 * Returns the user profile or throws.
 */
export async function assertRootOwner(userId: string, email: string | null): Promise<void> {
  if (!isSuperAdminEmail(email)) {
    throw new Error('OBSERVER_FORBIDDEN: Only the root owner can use observer mode')
  }
}

/**
 * Create a new observer session for the root owner on a target workspace.
 * The root owner is NOT added to workspace_members.
 */
export async function createObserverSession(params: {
  rootOwnerUserId: string
  targetWorkspaceId: string
  viewProfile?: ViewProfile
  reason?: string
  ip?: string
  userAgent?: string
}): Promise<ObserverSession> {
  const db = createAdminClient()

  // Verify target workspace exists
  const { data: ws } = await db
    .from('workspaces')
    .select('id')
    .eq('id', params.targetWorkspaceId)
    .single()

  if (!ws) {
    throw new Error('OBSERVER_TARGET_NOT_FOUND: Workspace does not exist')
  }

  // Revoke any existing active sessions for this root+target pair
  await db
    .from('observer_sessions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('root_owner_user_id', params.rootOwnerUserId)
    .eq('target_workspace_id', params.targetWorkspaceId)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())

  // Create new session
  const expiresAt = new Date()
  expiresAt.setHours(expiresAt.getHours() + SESSION_DURATION_HOURS)

  const { data, error } = await db
    .from('observer_sessions')
    .insert({
      root_owner_user_id: params.rootOwnerUserId,
      target_workspace_id: params.targetWorkspaceId,
      view_profile: params.viewProfile ?? 'owner',
      mode: 'read_only',
      reason: params.reason ?? null,
      ip: params.ip ?? null,
      user_agent: params.userAgent ?? null,
      expires_at: expiresAt.toISOString(),
    })
    .select(SESSION_SELECT)
    .single()

  if (error || !data) {
    throw new Error(`OBSERVER_SESSION_CREATE_FAILED: ${error?.message ?? 'Unknown error'}`)
  }

  return data as ObserverSession
}

/**
 * Get the active observer session for a root owner on a target workspace.
 * Returns null if no active session exists.
 */
export async function getActiveSession(
  rootOwnerUserId: string,
  targetWorkspaceId?: string,
): Promise<ObserverSession | null> {
  const db = createAdminClient()
  const now = new Date().toISOString()

  let query = db
    .from('observer_sessions')
    .select(SESSION_SELECT)
    .eq('root_owner_user_id', rootOwnerUserId)
    .is('revoked_at', null)
    .gt('expires_at', now)
    .order('created_at', { ascending: false })
    .limit(1)

  if (targetWorkspaceId) {
    query = query.eq('target_workspace_id', targetWorkspaceId)
  }

  const { data } = await query.single()
  return (data as ObserverSession) ?? null
}

/**
 * Revoke a specific observer session.
 */
export async function revokeSession(sessionId: string): Promise<void> {
  const db = createAdminClient()
  const { error } = await db
    .from('observer_sessions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', sessionId)
    .is('revoked_at', null)

  if (error) {
    throw new Error(`OBSERVER_REVOKE_FAILED: ${error.message}`)
  }
}

/**
 * Revoke all active observer sessions for a root owner.
 */
export async function revokeAllSessions(rootOwnerUserId: string): Promise<number> {
  const db = createAdminClient()
  const { data, error } = await db
    .from('observer_sessions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('root_owner_user_id', rootOwnerUserId)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .select('id')

  if (error) {
    throw new Error(`OBSERVER_REVOKE_ALL_FAILED: ${error.message}`)
  }
  return data?.length ?? 0
}

/**
 * Check if a session is currently active (not expired, not revoked).
 */
export function isSessionActive(session: ObserverSession): boolean {
  if (session.revoked_at) return false
  if (new Date(session.expires_at) <= new Date()) return false
  return true
}
