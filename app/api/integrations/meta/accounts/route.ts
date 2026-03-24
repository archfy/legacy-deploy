import { logIntegration } from '@/lib/integrations/observability'
import { parseBody, schemas } from '@/lib/api-schemas'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { getErrorMessage } from '@/lib/error-utils'
import type { WorkspaceIntegration } from '@/lib/types/app-database'
import type { GoogleCustomerAccount } from '@/lib/types/external-apis'
import { safeErrorMessage } from '@/lib/security'

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseBody(req, schemas.accountSelect)
  if (parsed.error) return parsed.error
  const { workspace_id, account_id, account_name } = parsed.data

    if (!workspace_id || !account_id) {
      return NextResponse.json({ error: 'workspace_id and account_id required' }, { status: 400 })
    }

    const auth = await verifyWorkspaceAccess(workspace_id)
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const { error } = await createAdminClient()
      .from('workspace_integrations')
      .update({ account_id, account_name, updated_at: new Date().toISOString() })
      .eq('workspace_id', workspace_id)
      .eq('provider', 'meta_ads')

    if (error) {
      return NextResponse.json({ error: safeErrorMessage(error) }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const message = getErrorMessage(error)
    logIntegration('meta_accounts_error', { level: 'error', provider: 'meta', message: `meta_accounts_error` })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  try {
    const workspaceId = req.nextUrl.searchParams.get('workspace_id')
    if (!workspaceId) {
      return NextResponse.json({ error: 'workspace_id required' }, { status: 400 })
    }

    const auth = await verifyWorkspaceAccess(workspaceId)
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const { data } = await createAdminClient()
      .from('workspace_integrations')
      .select('metadata')
      .eq('workspace_id', workspaceId)
      .eq('provider', 'meta_ads')
      .single()

    const integration = data as Pick<WorkspaceIntegration, 'metadata'> | null
    const metadata = integration?.metadata as { accounts?: GoogleCustomerAccount[] } | null
    return NextResponse.json({ accounts: metadata?.accounts ?? [] })
  } catch (error: unknown) {
    const message = getErrorMessage(error)
    logIntegration('meta_accounts_error', { level: 'error', provider: 'meta', message: `meta_accounts_error` })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
