import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { assertRootOwner, resolveObserverContext, isObserverContext, readOnlyTenantProjection } from '@/lib/observer'

export async function GET(req: NextRequest) {
  logIntegration('admin_observer_context_get_called', {})
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    await assertRootOwner(user.id, user.email ?? null)

    const targetWsId = req.nextUrl.searchParams.get('target_workspace_id') ?? undefined
    const includeProjection = req.nextUrl.searchParams.get('include_projection') === 'true'

    const ctx = await resolveObserverContext(user.id, user.email ?? null, targetWsId)

    if (!isObserverContext(ctx)) {
      return NextResponse.json({ active: false, session: null })
    }

    const response: Record<string, unknown> = {
      active: true,
      actor_type: ctx.actor_type,
      access_mode: ctx.access_mode,
      read_only: ctx.read_only,
      target_workspace_id: ctx.target_workspace_id,
      view_profile: ctx.view_profile,
      session: ctx.session,
    }

    if (includeProjection) {
      response.projection = await readOnlyTenantProjection(ctx)
    }

    return NextResponse.json(response)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
