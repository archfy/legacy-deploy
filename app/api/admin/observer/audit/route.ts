import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { assertRootOwner, queryAuditLog } from '@/lib/observer'

export async function GET(req: NextRequest) {
  logIntegration('admin_observer_audit_get_called', {})
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    await assertRootOwner(user.id, user.email ?? null)

    const sessionId = req.nextUrl.searchParams.get('session_id') ?? undefined
    const targetWsId = req.nextUrl.searchParams.get('target_workspace_id') ?? undefined
    const limit = parseInt(req.nextUrl.searchParams.get('limit') ?? '100', 10)

    const entries = await queryAuditLog({
      sessionId,
      targetWorkspaceId: targetWsId,
      limit: Math.min(limit, 500),
    })

    return NextResponse.json({ entries, count: entries.length })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
