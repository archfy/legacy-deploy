import { cookies } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { isAdminLike, isSuperAdminEmail } from '@/lib/super-admin'

/**
 * Resolves the current workspace for a user.
 * Priority: observer mode cookie → admin impersonation cookie → workspace_members lookup.
 * Returns workspace info or null if no workspace found.
 */
export async function resolveWorkspace(userId: string): Promise<{
  id: string
  name: string
  plan_type: string
  slug: string
  is_active: boolean
} | null> {
  type ResolvedWorkspace = {
    id: string
    name: string
    plan_type: string
    slug: string
    is_active: boolean
  }

  type WorkspaceMembershipRow = {
    workspace_id: string
    workspaces: ResolvedWorkspace | null
  }

  const cookieStore = await cookies()
  const adminSupabase = createAdminClient()

  // ═══ 1. Observer mode: root owner observing a workspace ═══
  const observerTargetWsId = cookieStore.get('observer_target_workspace_id')?.value
  if (observerTargetWsId) {
    const { data: profile } = await adminSupabase
      .from('profiles')
      .select('role, email')
      .eq('id', userId)
      .single()

    if (isSuperAdminEmail(profile?.email)) {
      const { data: ws } = await adminSupabase
        .from('workspaces')
        .select('id, name, plan_type, slug, is_active')
        .eq('id', observerTargetWsId)
        .single()
      if (ws) return ws
    }
  }

  // ═══ 2. Admin impersonation (legacy) ═══
  const impersonateWsId = cookieStore.get('admin_viewing_workspace_id')?.value
  if (impersonateWsId) {
    const { data: profile } = await adminSupabase
      .from('profiles')
      .select('role, email')
      .eq('id', userId)
      .single()

    if (isAdminLike(profile?.role, profile?.email)) {
      const { data: ws } = await adminSupabase
        .from('workspaces')
        .select('id, name, plan_type, slug, is_active')
        .eq('id', impersonateWsId)
        .single()
      if (ws) return ws
    }
  }

  // ═══ 3. Normal flow: workspace_members lookup ═══
  const { data: membership } = await adminSupabase
    .from('workspace_members')
    .select('workspace_id, workspaces(id, name, plan_type, slug, is_active)')
    .eq('user_id', userId)
    .eq('is_active', true)
    .limit(1)
    .single()

  return (membership as WorkspaceMembershipRow | null)?.workspaces ?? null
}
