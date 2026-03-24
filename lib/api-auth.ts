import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { getSupabaseAnonKey, getSupabaseServerUrl } from '@/lib/supabase/config'
import { isAdminLike } from '@/lib/super-admin'
import { resolvePermissions, hasPermission, type PermissionsMap } from '@/lib/permissions'
import { getRedis } from '@/lib/redis'
import type { User } from '@supabase/supabase-js'

type AuthError = { error: string; status: number }
export type AuthSuccess = {
  user: User
  workspaceId: string
  role: string
  permissions: PermissionsMap
  isAdmin: boolean
}
type AuthResult = AuthError | AuthSuccess

// Auth cache: 30s TTL — avoids 2 DB queries (membership + profile) per request
const AUTH_CACHE_TTL = 30

type CachedAuth = {
  memberRole: string | null
  memberPermissions: Record<string, unknown> | null
  profileRole: string | null
  isAdmin: boolean
}

async function getCachedAuth(userId: string, workspaceId: string): Promise<CachedAuth | null> {
  const redis = getRedis()
  if (!redis) return null
  try {
    const cached = await redis.get<CachedAuth>(`auth:${userId}:${workspaceId}`)
    return cached ?? null
  } catch {
    return null
  }
}

async function setCachedAuth(userId: string, workspaceId: string, data: CachedAuth): Promise<void> {
  const redis = getRedis()
  if (!redis) return
  try {
    await redis.set(`auth:${userId}:${workspaceId}`, data, { ex: AUTH_CACHE_TTL })
  } catch {
    // cache miss is fine
  }
}

/**
 * Verify that the current user is authenticated and has access to the given workspace.
 * Returns user, workspaceId, role, permissions, and isAdmin flag.
 */
export async function verifyWorkspaceAccess(workspaceId: string | null | undefined): Promise<AuthResult> {
  if (!workspaceId) {
    return { error: 'workspace_id required', status: 400 }
  }

  const cookieStore = await cookies()
  const supabaseUrl = getSupabaseServerUrl()
  const anonKey = getSupabaseAnonKey()

  if (!supabaseUrl || !anonKey) {
    return { error: 'Supabase configuration missing', status: 500 }
  }

  const supabase = createServerClient(
    supabaseUrl,
    anonKey,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll() { /* read-only in API routes */ },
      },
    },
  )

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Unauthorized', status: 401 }
  }

  // ── Check Redis cache first (avoids 2 DB queries) ──
  const cached = await getCachedAuth(user.id, workspaceId)
  if (cached) {
    const memberRole = cached.isAdmin ? 'owner' : (cached.memberRole ?? 'mentee')
    const permissions = resolvePermissions(
      memberRole,
      cached.memberPermissions,
    )
    return { user, workspaceId, role: memberRole, permissions, isAdmin: cached.isAdmin }
  }

  // ── DB queries (cache miss) ──
  const adminSupabase = createAdminClient()
  const { data: member } = await adminSupabase
    .from('workspace_members')
    .select('workspace_id, role, permissions')
    .eq('user_id', user.id)
    .eq('workspace_id', workspaceId)
    .eq('is_active', true)
    .single()

  // Also allow admins to access any workspace
  const { data: profile } = await adminSupabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  const isAdmin = isAdminLike(profile?.role, user.email)

  if (!member && !isAdmin) {
    return { error: 'Forbidden', status: 403 }
  }

  // Admins get owner-level permissions; members get their actual role
  const memberRole = isAdmin ? 'owner' : (member?.role ?? 'mentee')
  const permissions = resolvePermissions(
    memberRole,
    member?.permissions as Record<string, unknown> | null,
  )

  // ── Populate cache for next request ──
  await setCachedAuth(user.id, workspaceId, {
    memberRole: member?.role ?? null,
    memberPermissions: (member?.permissions as Record<string, unknown> | null) ?? null,
    profileRole: profile?.role ?? null,
    isAdmin,
  })

  return { user, workspaceId, role: memberRole, permissions, isAdmin }
}

/**
 * Check if the authenticated user has a specific permission.
 * Use after verifyWorkspaceAccess().
 *
 * @example
 *   const auth = await verifyWorkspaceAccess(workspace_id)
 *   if ('error' in auth) return NextResponse.json(...)
 *   if (!checkPermission(auth, 'midia_analytics.influencers')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
 */
export function checkPermission(auth: AuthSuccess, permissionPath: string): boolean {
  if (auth.isAdmin) return true
  return hasPermission(auth.permissions, permissionPath)
}

/**
 * Check if user has write access (owner or manager role).
 * Use for destructive operations (create, update, delete).
 */
export function canWrite(auth: AuthSuccess): boolean {
  if (auth.isAdmin) return true
  return ['owner', 'manager'].includes(auth.role)
}

/**
 * Check if user has at least collaborator-level access.
 * Use for read operations on sensitive data (financials, integrations).
 */
export function canReadSensitive(auth: AuthSuccess): boolean {
  if (auth.isAdmin) return true
  return ['owner', 'manager', 'collaborator'].includes(auth.role)
}
