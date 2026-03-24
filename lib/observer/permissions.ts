/* ═══ MÓDULO: ObserverPermissions ═══
   ID: M04
   ORIGEM: "view_profile simulada (owner/admin/member/custom) sem trocar identidade"
   DEPENDE DE: M02 (ObserverSession)
   RECEBE: view_profile from observer_session
   EXPÕE: resolveObserverPermissions, getObserverViewRole
   ESTADO: none (pure projection)
   BINDINGS CONTRATUAIS: identidade_soberana, perspectiva_simulada, read_only
═══ */

import { resolvePermissions, type PermissionsMap } from '@/lib/permissions'
import type { ViewProfile } from './session'

/**
 * Resolve the projected permissions for an observer view_profile.
 * This does NOT change the observer's identity — it only determines
 * what data surfaces are visible during observation.
 *
 * The observer sees the workspace AS IF they had the given role,
 * but remains the root owner (global identity).
 */
export function resolveObserverPermissions(viewProfile: ViewProfile): PermissionsMap {
  // Map view_profile to the workspace role for permission resolution
  const roleMap: Record<ViewProfile, string> = {
    owner: 'owner',
    manager: 'manager',
    collaborator: 'collaborator',
    mentee: 'mentee',
    custom: 'owner', // custom defaults to full view
  }

  const role = roleMap[viewProfile] ?? 'owner'
  return resolvePermissions(role, null)
}

/**
 * Get the workspace role string for the observer's view_profile.
 * Used for query scoping — NOT for identity.
 */
export function getObserverViewRole(viewProfile: ViewProfile): string {
  const roleMap: Record<ViewProfile, string> = {
    owner: 'owner',
    manager: 'manager',
    collaborator: 'collaborator',
    mentee: 'mentee',
    custom: 'owner',
  }
  return roleMap[viewProfile] ?? 'owner'
}
