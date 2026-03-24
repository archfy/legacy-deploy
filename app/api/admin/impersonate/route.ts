import { logIntegration } from '@/lib/integrations/observability'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isAdminLike } from '@/lib/super-admin'

// POST: Set admin_viewing_workspace_id cookie
export async function POST(request: Request) {
  logIntegration('admin_impersonate_post_called', {})
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const adminSupabase = createAdminClient()
  const { data: profile } = await adminSupabase
    .from('profiles')
    .select('role, email')
    .eq('id', user.id)
    .single()

  if (!isAdminLike(profile?.role, user.email ?? profile?.email)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await request.json().catch(() => null)
  const workspace_id = body?.workspace_id
  if (!workspace_id) return NextResponse.json({ error: 'workspace_id required' }, { status: 400 })

  // Verify workspace exists
  const { data: ws } = await adminSupabase
    .from('workspaces')
    .select('id, name')
    .eq('id', workspace_id)
    .single()

  if (!ws) return NextResponse.json({ error: 'Workspace not found' }, { status: 404 })

  const cookieStore = await cookies()
  cookieStore.set('admin_viewing_workspace_id', workspace_id, {
    path: '/',
    httpOnly: true,
    maxAge: 60 * 60 * 4, // 4 hours
    sameSite: 'lax',
  })

  return NextResponse.json({ success: true, workspace: ws })
}

// DELETE: Clear the impersonation cookie
export async function DELETE() {
  logIntegration('admin_impersonate_delete_called', {})
  const cookieStore = await cookies()
  cookieStore.delete('admin_viewing_workspace_id')
  return NextResponse.json({ success: true })
}
