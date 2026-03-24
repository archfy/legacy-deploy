import { logIntegration } from '@/lib/integrations/observability'
import { integrationErrorResponse, INT_AUTH_001_TOKEN_EXPIRED } from '@/lib/integrations/errors'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'
import { refreshGoogleToken } from '@/lib/integrations/token-refresh'
import type { GoogleAccountSummaryResponse } from '@/lib/types/external-apis'

const WORKSPACE_INTEGRATION_SELECT = 'id, workspace_id, provider, access_token, refresh_token, token_expires_at, metadata, updated_at'

export async function GET(req: NextRequest) {
  logIntegration('integrations_ga4_properties_get_called', {})
  const workspaceId = req.nextUrl.searchParams.get('workspace_id')
  if (!workspaceId) return NextResponse.json({ error: 'workspace_id required' }, { status: 400 })

  const auth = await verifyWorkspaceAccess(workspaceId)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data: integration } = await createAdminClient()
    .from('workspace_integrations')
    .select(WORKSPACE_INTEGRATION_SELECT)
    .eq('workspace_id', workspaceId)
    .eq('provider', 'google_ads')
    .single()

  if (!integration) return NextResponse.json({ error: 'Google not connected' }, { status: 404 })

  const tokenResult = await refreshGoogleToken({
    workspace_id: workspaceId,
    provider: 'google_ads',
    access_token: integration.access_token as string | null,
    refresh_token: integration.refresh_token as string | null,
    token_expires_at: integration.token_expires_at as string | null,
  })
  if (!tokenResult.ok) return integrationErrorResponse(INT_AUTH_001_TOKEN_EXPIRED, 401, { provider: 'ga4' })
  const accessToken = tokenResult.access_token

  try {
    const res = await fetch(
      'https://analyticsadmin.googleapis.com/v1beta/accountSummaries',
      { headers: { 'Authorization': `Bearer ${accessToken}` }, signal: AbortSignal.timeout(15000) }
    )

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      if (res.status === 403) {
        return NextResponse.json({
          error: 'Analytics scope not authorized. Reconnect Google to grant GA4 access.',
          needs_reconnect: true,
        }, { status: 403 })
      }
      const apiMessage = typeof err === 'object' && err && 'error' in err
        ? ((err as { error?: { message?: string } }).error?.message || 'GA4 API error')
        : 'GA4 API error'
      return NextResponse.json({ error: apiMessage }, { status: res.status })
    }

    const data = await res.json() as GoogleAccountSummaryResponse
    const properties: { property_id: string; display_name: string; account_name: string }[] = []

    for (const acct of data.accountSummaries ?? []) {
      for (const prop of acct.propertySummaries ?? []) {
        properties.push({
          property_id: prop.property?.replace('properties/', '') || '',
          display_name: prop.displayName || 'Unknown',
          account_name: acct.displayName || 'Unknown',
        })
      }
    }

    return NextResponse.json({ properties })
  } catch (error: unknown) {
    return NextResponse.json({ error: safeErrorMessage(error) }, { status: 500 })
  }
}
