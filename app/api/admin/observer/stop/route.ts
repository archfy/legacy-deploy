import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { assertRootOwner, revokeSession, revokeAllSessions, getActiveSession } from '@/lib/observer'
import { emitAuditEntry } from '@/lib/observer/audit'
import { resolveObserverContext, isObserverContext } from '@/lib/observer/context'
import { adminSchemas } from '@/lib/api-schemas'

function clearObserverCookies(response: NextResponse): NextResponse {
  response.cookies.set('observer_session_id', '', { path: '/', maxAge: 0 })
  response.cookies.set('observer_target_workspace_id', '', { path: '/', maxAge: 0 })
  response.cookies.set('observer_actor_user_id', '', { path: '/', maxAge: 0 })
  response.cookies.set('observer_view_profile', '', { path: '/', maxAge: 0 })
  return response
}

export async function POST(req: NextRequest) {
  logIntegration('admin_observer_stop_post_called', {})
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    await assertRootOwner(user.id, user.email ?? null)

    const raw = await req.json().catch(() => null)
    const parsed = adminSchemas.observerStop.partial().safeParse(raw)
    if (!parsed.success) return NextResponse.json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 422 })
    const { session_id, revoke_all, target_workspace_id } = parsed.data

    // Emit audit for session end
    const ctx = await resolveObserverContext(user.id, user.email ?? null)
    if (isObserverContext(ctx)) {
      await emitAuditEntry({
        ctx,
        routeAccessed: '/api/admin/observer/stop',
        httpMethod: 'POST',
        reason: 'session_revoked_by_root_owner',
      })
    }

    if (revoke_all) {
      const count = await revokeAllSessions(user.id)
      return clearObserverCookies(NextResponse.json({ success: true, revoked: count }))
    }

    if (session_id) {
      await revokeSession(session_id)
      return clearObserverCookies(NextResponse.json({ success: true }))
    }

    if (target_workspace_id) {
      const session = await getActiveSession(user.id, target_workspace_id)
      if (session) {
        await revokeSession(session.id)
        return clearObserverCookies(NextResponse.json({ success: true }))
      }
      return NextResponse.json({ error: 'No active session for this workspace' }, { status: 404 })
    }

    return NextResponse.json({ error: 'session_id, target_workspace_id, or revoke_all required' }, { status: 400 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
