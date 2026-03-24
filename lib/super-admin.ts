import { env } from '@/lib/env'
import type { AdminRole } from '@/lib/types/database'

/**
 * Super-admin email. Read from SUPER_ADMIN_EMAIL env var.
 * Falls back to empty string if not set — effectively disabling super-admin
 * unless explicitly configured.
 */
function getSuperAdminEmailFromEnv(): string {
  return (env.SUPER_ADMIN_EMAIL ?? '').trim().toLowerCase()
}

const INTERNAL_ROLES = ['admin', 'cx', 'financial', 'mentor'] as const
const INTERNAL_TEAM_VISIBLE_ROLES: AdminRole[] = ['admin', 'mentor', 'lideranca', 'cx', 'financeiro']
const INTERNAL_TEAM_ADMIN_MANAGED_ROLES: AdminRole[] = ['mentor', 'lideranca', 'cx', 'financeiro']

export function getSuperAdminEmail() {
  return getSuperAdminEmailFromEnv()
}

export function isSuperAdminEmail(email: string | null | undefined) {
  const superEmail = getSuperAdminEmailFromEnv()
  if (!superEmail) return false // no super-admin configured
  return (email ?? '').trim().toLowerCase() === superEmail
}

export function isAdminLike(role: string | null | undefined, email: string | null | undefined) {
  return role === 'admin' || isSuperAdminEmail(email)
}

export function isInternalLike(role: string | null | undefined, email: string | null | undefined) {
  return INTERNAL_ROLES.includes((role ?? '') as (typeof INTERNAL_ROLES)[number]) || isSuperAdminEmail(email)
}

export function isInternalTeamManager(adminRole: string | null | undefined, email: string | null | undefined) {
  return isSuperAdminEmail(email) || adminRole === 'admin'
}

export function getAssignableInternalRoles(
  adminRole: string | null | undefined,
  email: string | null | undefined,
) {
  return isSuperAdminEmail(email)
    ? INTERNAL_TEAM_VISIBLE_ROLES
    : isInternalTeamManager(adminRole, email)
      ? INTERNAL_TEAM_ADMIN_MANAGED_ROLES
      : []
}

export function canAssignInternalRole(
  adminRole: string | null | undefined,
  email: string | null | undefined,
  targetRole: string | null | undefined,
) {
  return getAssignableInternalRoles(adminRole, email).includes((targetRole ?? '') as AdminRole)
}

export function isVisibleInternalProfile(email: string | null | undefined) {
  return !isSuperAdminEmail(email)
}
