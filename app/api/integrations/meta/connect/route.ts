import { logIntegration } from '@/lib/integrations/observability'
import { env } from '@/lib/env'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  logIntegration('integrations_meta_connect_get_called', {})
  const workspaceId = req.nextUrl.searchParams.get('workspace_id')
  if (!workspaceId) {
    return NextResponse.json({ error: 'workspace_id required' }, { status: 400 })
  }

  const params = new URLSearchParams({
    client_id: env.FACEBOOK_APP_ID ?? '',
    redirect_uri: `${req.nextUrl.origin}/api/integrations/meta/callback`,
    scope: 'ads_read,business_management,public_profile',
    state: workspaceId,
    response_type: 'code',
  })

  return NextResponse.redirect(
    `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`
  )
}
