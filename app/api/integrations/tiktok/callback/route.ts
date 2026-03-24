import { logIntegration } from '@/lib/integrations/observability'
import { env } from '@/lib/env'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { encryptToken, isEncryptionEnabled } from '@/lib/integrations/token-crypto'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type BroadClient = { from: (table: string) => any }

/**
 * GET /api/integrations/tiktok/callback
 * TikTok OAuth callback — exchanges code for access token, stores credentials.
 */
export async function GET(req: NextRequest) {
  logIntegration('integrations_tiktok_callback_get_called', {})
  const code = req.nextUrl.searchParams.get('code')
  const state = req.nextUrl.searchParams.get('state')
  const errorParam = req.nextUrl.searchParams.get('error')

  if (errorParam) {
    return NextResponse.redirect(new URL(`/integrations?error=${errorParam}`, req.nextUrl.origin))
  }

  if (!code || !state) {
    return NextResponse.redirect(new URL('/integrations?error=missing_params', req.nextUrl.origin))
  }

  // Decode state to get workspace_id
  let workspaceId: string
  try {
    const parsed = JSON.parse(Buffer.from(state, 'base64url').toString())
    workspaceId = parsed.workspace_id
  } catch {
    return NextResponse.redirect(new URL('/integrations?error=invalid_state', req.nextUrl.origin))
  }

  // Exchange code for access token
  const clientKey = env.TIKTOK_CLIENT_KEY
  const clientSecret = env.TIKTOK_CLIENT_SECRET

  if (!clientKey || !clientSecret) {
    return NextResponse.redirect(new URL('/integrations?error=config_missing', req.nextUrl.origin))
  }

  const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      code,
      grant_type: 'authorization_code',
      redirect_uri: `${env.NEXT_PUBLIC_BASE_URL}/api/integrations/tiktok/callback`,
    }),
    signal: AbortSignal.timeout(15000),
  })

  if (!tokenRes.ok) {
    return NextResponse.redirect(new URL('/integrations?error=token_exchange_failed', req.nextUrl.origin))
  }

  const tokenData = await tokenRes.json() as {
    access_token: string
    open_id: string
    expires_in: number
    refresh_token?: string
    refresh_expires_in?: number
    scope: string
  }

  // Store credentials
  const db = createAdminClient() as unknown as BroadClient
  const credentials = isEncryptionEnabled()
    ? encryptToken(tokenData.access_token)
    : tokenData.access_token

  const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString()

  await db.from('workspace_integrations').upsert({
    workspace_id: workspaceId,
    provider: 'tiktok_ads',
    status: 'connected_ready',
    credentials_encrypted: credentials,
    metadata: {
      tiktok_user_id: tokenData.open_id,
      scope: tokenData.scope,
      refresh_token: tokenData.refresh_token,
      refresh_expires_in: tokenData.refresh_expires_in,
    },
    token_expires_at: expiresAt,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'workspace_id,provider' })

  return NextResponse.redirect(new URL('/integrations?connected=tiktok', req.nextUrl.origin))
}
