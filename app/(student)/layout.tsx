/* eslint-disable @typescript-eslint/no-explicit-any */
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { resolvePermissions } from '@/lib/permissions'
import { isAdminLike, isSuperAdminEmail } from '@/lib/super-admin'
import { getActiveSession } from '@/lib/observer/session'
import { resolveObserverPermissions } from '@/lib/observer/permissions'
import StudentLayoutShell from './StudentLayoutShell'
import { ObserverBanner } from './ObserverBanner'

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode
}) {
  type MembershipRow = {
    workspace_id: string
    role: string | null
    permissions: Record<string, unknown> | null
    workspaces: { name: string | null } | null
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const adminSupabase = createAdminClient()

  // Check for observer mode cookie (takes priority over impersonation)
  const cookieStore = await cookies()
  const observerSessionId = cookieStore.get('observer_session_id')?.value
  const observerTargetWsId = cookieStore.get('observer_target_workspace_id')?.value

  // Check for admin impersonation cookie (legacy)
  const impersonateWsId = cookieStore.get('admin_viewing_workspace_id')?.value

  const { data: profile } = await supabase
    .from('profiles')
    .select('name, role')
    .eq('id', user.id)
    .single()

  const isAdmin = isAdminLike(profile?.role, user.email)
  const isRootOwner = isSuperAdminEmail(user.email)
  let workspaceName: string | null = null
  let memberRole: string | null = null
  let resolvedPermissions: ReturnType<typeof resolvePermissions> | null = null
  let adminImpersonating: string | null = null
  let resolvedWorkspaceId = ''
  let observerMode: { workspaceName: string; viewProfile: string; sessionId: string; targetWorkspaceId: string } | null = null

  if (isRootOwner && observerSessionId && observerTargetWsId) {
    // ═══ OBSERVER MODE: root owner observing a workspace read-only ═══
    // The root owner is NOT in workspace_members. Resolve via observer_session.
    const session = await getActiveSession(user.id, observerTargetWsId)
    if (session) {
      const { data: ws } = await adminSupabase
        .from('workspaces')
        .select('name')
        .eq('id', observerTargetWsId)
        .single()

      workspaceName = ws?.name || 'Workspace'
      resolvedWorkspaceId = observerTargetWsId
      memberRole = session.view_profile // projected role for UI rendering
      resolvedPermissions = resolveObserverPermissions(session.view_profile as any)
      observerMode = {
        workspaceName: workspaceName ?? 'Workspace',
        viewProfile: session.view_profile,
        sessionId: session.id,
        targetWorkspaceId: observerTargetWsId,
      }
    }
  } else if (isAdmin && impersonateWsId) {
    // Admin impersonation: use the specified workspace
    const { data: ws } = await adminSupabase
      .from('workspaces')
      .select('name')
      .eq('id', impersonateWsId)
      .single()

    workspaceName = ws?.name || null
    resolvedWorkspaceId = impersonateWsId
    memberRole = 'owner' // Admin gets full owner permissions
    resolvedPermissions = resolvePermissions('owner', null)
    adminImpersonating = workspaceName
  } else {
    // Normal flow: get user's own membership
    const { data: membership } = await adminSupabase
      .from('workspace_members')
      .select('workspace_id, role, permissions, workspaces(name)')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .limit(1)
      .single()

    const typedMembership = membership as MembershipRow | null
    workspaceName = typedMembership?.workspaces?.name || null
    resolvedWorkspaceId = typedMembership?.workspace_id || ''
    memberRole = membership?.role || null
    resolvedPermissions = memberRole
      ? resolvePermissions(memberRole, membership?.permissions as Record<string, unknown> | null)
      : null
  }

  return (
    <>
      {observerMode && (
        <ObserverBanner
          workspaceName={observerMode.workspaceName}
          viewProfile={observerMode.viewProfile}
          sessionId={observerMode.sessionId}
          targetWorkspaceId={observerMode.targetWorkspaceId}
        />
      )}
      <StudentLayoutShell
        profile={profile}
        workspaceName={workspaceName}
        workspaceId={resolvedWorkspaceId}
        memberRole={memberRole}
        permissions={resolvedPermissions}
        adminImpersonating={adminImpersonating}
      >
        {children}
      </StudentLayoutShell>
    </>
  )
}
