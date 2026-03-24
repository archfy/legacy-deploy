import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createObserverSession, assertRootOwner, type ViewProfile } from '@/lib/observer'
import { adminSchemas } from '@/lib/api-schemas'

export async function POST(req: NextRequest) {
  logIntegration('admin_observer_start_post_called', {})
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    await assertRootOwner(user.id, user.email ?? null)

    const raw = await req.json().catch(() => null)
    const parsed = adminSchemas.observerStart.safeParse(raw)
    if (!parsed.success) return NextResponse.json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 422 })
    const { target_workspace_id, view_profile, reason } = parsed.data

    if (!target_workspace_id) {
      return NextResponse.json({ error: 'target_workspace_id required' }, { status: 400 })
    }

    const session = await createObserverSession({
      rootOwnerUserId: user.id,
      targetWorkspaceId: target_workspace_id,
      viewProfile: (view_profile ?? 'owner') as ViewProfile,
      reason: reason ?? undefined,
      ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined,
      userAgent: req.headers.get('user-agent') ?? undefined,
    })

    // Set observer cookies for middleware mutation blocking + audit (M06 + M08)
    const response = NextResponse.json({ success: true, session })
    const cookieOpts = { path: '/', httpOnly: true, sameSite: 'lax' as const, maxAge: 60 * 60 * 4 }
    response.cookies.set('observer_session_id', session.id, cookieOpts)
    response.cookies.set('observer_target_workspace_id', target_workspace_id, cookieOpts)
    response.cookies.set('observer_actor_user_id', user.id, cookieOpts)
    response.cookies.set('observer_view_profile', session.view_profile, cookieOpts)
    return response
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal error'
    const status = message.includes('FORBIDDEN') ? 403 : message.includes('NOT_FOUND') ? 404 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
