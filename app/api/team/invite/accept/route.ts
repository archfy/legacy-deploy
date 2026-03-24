import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import type { WorkspaceInvite, WorkspaceRole } from '@/lib/types/database'

type PendingWorkspaceInvite = Pick<
  WorkspaceInvite,
  'id' | 'workspace_id' | 'email' | 'role' | 'permissions' | 'status' | 'expires_at' | 'created_at'
>

export async function POST(request: NextRequest) {
  logIntegration('team_invite_accept_post_called', {})
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const body = await request.json().catch(() => null)
    const token = body?.token
    if (!token) {
      return NextResponse.json({ error: 'Token obrigatório' }, { status: 400 })
    }

    const adminSupabase = createAdminClient()

    // Find invite
    const { data: invite } = await adminSupabase
      .from('workspace_invites')
      .select('id, workspace_id, email, role, permissions, status, expires_at, created_at')
      .eq('token', token)
      .eq('status', 'pending')
      .single()

    const pendingInvite = invite as PendingWorkspaceInvite | null

    if (!pendingInvite) {
      return NextResponse.json({ error: 'Convite não encontrado ou já utilizado' }, { status: 404 })
    }

    // Check not expired
    if (new Date(pendingInvite.expires_at) < new Date()) {
      await adminSupabase
        .from('workspace_invites')
        .update({ status: 'expired' })
        .eq('id', pendingInvite.id)
      return NextResponse.json({ error: 'Convite expirado' }, { status: 410 })
    }

    // Verify email matches (case-insensitive)
    if (pendingInvite.email.toLowerCase() !== user.email?.toLowerCase()) {
      return NextResponse.json({ error: 'Este convite foi enviado para outro email' }, { status: 403 })
    }

    // Upsert workspace member
    const { data: existingMember } = await adminSupabase
      .from('workspace_members')
      .select('id, is_active')
      .eq('workspace_id', pendingInvite.workspace_id)
      .eq('user_id', user.id)
      .single()

    if (existingMember) {
      if (!existingMember.is_active) {
        await adminSupabase
          .from('workspace_members')
          .update({
            is_active: true,
            role: pendingInvite.role as WorkspaceRole,
            permissions: pendingInvite.permissions,
            accepted_at: new Date().toISOString(),
          })
          .eq('id', existingMember.id)
      }
    } else {
      await adminSupabase.from('workspace_members').insert({
        workspace_id: pendingInvite.workspace_id,
        user_id: user.id,
        role: pendingInvite.role as WorkspaceRole,
        permissions: pendingInvite.permissions,
        invited_at: pendingInvite.created_at,
        accepted_at: new Date().toISOString(),
        is_active: true,
      })
    }

    // Mark invite as accepted
    await adminSupabase
      .from('workspace_invites')
      .update({ status: 'accepted', accepted_at: new Date().toISOString() })
      .eq('id', pendingInvite.id)

    return NextResponse.json({
      success: true,
      workspace_id: pendingInvite.workspace_id,
      role: pendingInvite.role,
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro interno' },
      { status: 500 },
    )
  }
}
