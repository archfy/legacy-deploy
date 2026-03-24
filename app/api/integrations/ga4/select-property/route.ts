import { logIntegration } from '@/lib/integrations/observability'
import { parseBody, integrationSchemas } from '@/lib/api-schemas'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { getErrorMessage } from '@/lib/error-utils'
import type { WorkspaceIntegration } from '@/lib/types/app-database'

type GoogleIntegrationMetadata = {
  ga4_property_id?: string
  ga4_property_name?: string
}

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseBody(req, integrationSchemas.ga4SelectProperty)
    if (parsed.error) return parsed.error
    const { workspace_id, property_id, property_name } = parsed.data
    if (!workspace_id || !property_id) {
      return NextResponse.json({ error: 'workspace_id and property_id required' }, { status: 400 })
    }

    const auth = await verifyWorkspaceAccess(workspace_id)
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const { data: integration } = await createAdminClient()
      .from('workspace_integrations')
      .select('metadata')
      .eq('workspace_id', workspace_id)
      .eq('provider', 'google_ads')
      .single()

    if (!integration) {
      return NextResponse.json({ error: 'Google not connected' }, { status: 404 })
    }

    const typedIntegration = integration as Pick<WorkspaceIntegration, 'metadata'>
    const metadata = (typedIntegration.metadata ?? {}) as GoogleIntegrationMetadata

    await createAdminClient()
      .from('workspace_integrations')
      .update({
        metadata: {
          ...metadata,
          ga4_property_id: property_id,
          ga4_property_name: property_name || property_id,
        },
        updated_at: new Date().toISOString(),
      })
      .eq('workspace_id', workspace_id)
      .eq('provider', 'google_ads')

    return NextResponse.json({ success: true, property_id })
  } catch (error: unknown) {
    const message = getErrorMessage(error)
    logIntegration('ga4_select_property_error', { level: 'error', provider: 'ga4', message: `ga4_select_property_error` })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
