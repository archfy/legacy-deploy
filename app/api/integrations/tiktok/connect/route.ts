import { logIntegration } from '@/lib/integrations/observability'
import { parseBody, integrationSchemas } from '@/lib/api-schemas'
import { env } from '@/lib/env'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'

/**
 * POST /api/integrations/tiktok/connect
 * Initiates TikTok OAuth flow — redirects to TikTok authorization page.
 */
export async function POST(req: NextRequest) {
  logIntegration('integrations_tiktok_connect_post_called', {})
  const parsed = await parseBody(req, integrationSchemas.tiktokConnect)
  if (parsed.error) return parsed.error
  const body = parsed.data
  if (!body?.workspace_id) return NextResponse.json({ error: 'workspace_id required' }, { status: 400 })

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return NextResponse.json({ error: 'Unauthorized' }, { status: auth.status })
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const clientKey = env.TIKTOK_CLIENT_KEY
  if (!clientKey) return NextResponse.json({ error: 'TikTok client key not configured' }, { status: 500 })

  const redirectUri = `${env.NEXT_PUBLIC_BASE_URL}/api/integrations/tiktok/callback`
  const scope = 'user.info.basic,video.list,video.publish,comment.list'
  const state = Buffer.from(JSON.stringify({ workspace_id: auth.workspaceId })).toString('base64url')

  const authUrl = new URL('https://www.tiktok.com/v2/auth/authorize/')
  authUrl.searchParams.set('client_key', clientKey)
  authUrl.searchParams.set('scope', scope)
  authUrl.searchParams.set('response_type', 'code')
  authUrl.searchParams.set('redirect_uri', redirectUri)
  authUrl.searchParams.set('state', state)

  return NextResponse.json({ url: authUrl.toString() })
}
