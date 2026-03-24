import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission, canWrite } from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseBody, schemas } from '@/lib/api-schemas'
import { getErrorMessage } from '@/lib/error-utils'
import { safeErrorMessage } from '@/lib/security'

export async function POST(req: NextRequest) {
  try {
    // ── Validate input ──
    const parsed = await parseBody(req, schemas.disconnectIntegration)
    if (parsed.error) return parsed.error
    const { workspace_id, provider } = parsed.data

    const auth = await verifyWorkspaceAccess(workspace_id)
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (!canWrite(auth)) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })

    const supabase = createAdminClient()

    const { error } = await supabase
      .from('workspace_integrations')
      .delete()
      .eq('workspace_id', workspace_id)
      .eq('provider', provider)

    if (error) return NextResponse.json({ error: safeErrorMessage(error) }, { status: 500 })

    // Limpa métricas também
    await supabase
      .from('ads_metrics')
      .delete()
      .eq('workspace_id', workspace_id)
      .eq('provider', provider)

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const message = getErrorMessage(error)
    logIntegration('disconnect_error', { level: 'error', provider: 'disconnect', message: `disconnect_error` })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
