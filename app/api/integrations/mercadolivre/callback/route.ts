import { env } from '@/lib/env'
import { encryptToken, assertEncryptionReady } from '@/lib/integrations/token-crypto'
import {
  INT_CONFIG_001_ENCRYPTION_KEY,
  integrationErrorRedirect,
} from '@/lib/integrations/errors'
import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { WorkspaceIntegration } from '@/lib/types/app-database'
import type {
  MercadoLivreIntegrationMetadata,
  MercadoLivreOAuthTokenResponse,
  MercadoLivreUserProfile,
} from '@/lib/types/external-apis'

function expiresAtFromNow(seconds: number) {
  return new Date(new Date().getTime() + seconds * 1000).toISOString()
}

export async function GET(req: NextRequest) {
  try { assertEncryptionReady() } catch { return NextResponse.redirect(integrationErrorRedirect(req.nextUrl.origin, '/integracoes', INT_CONFIG_001_ENCRYPTION_KEY, { provider: 'config_check' })) }
  const code = req.nextUrl.searchParams.get('code')
  const state = req.nextUrl.searchParams.get('state')

  if (!code || !state) {
    return NextResponse.redirect(new URL('/integracoes?error=missing_params', req.url))
  }

  const workspaceId = state.split(':')[0]

  // Fetch code_verifier from pending row
  const { data: pending } = await createAdminClient()
    .from('workspace_integrations')
    .select('metadata')
    .eq('workspace_id', workspaceId)
    .eq('provider', 'mercadolivre_pending')
    .single()

  const pendingIntegration = pending as Pick<WorkspaceIntegration, 'metadata'> | null
  const pendingMetadata = (pendingIntegration?.metadata ?? {}) as MercadoLivreIntegrationMetadata

  if (!pendingMetadata.code_verifier) {
    return NextResponse.redirect(new URL('/integracoes?error=no_verifier', req.url))
  }

  const codeVerifier = pendingMetadata.code_verifier

  // Exchange code for tokens
  const tokenRes: Response = await fetch('https://api.mercadolibre.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      client_id: env.MERCADOLIVRE_CLIENT_ID ?? '',
      client_secret: env.MERCADOLIVRE_CLIENT_SECRET ?? '',
      code,
      redirect_uri: env.MERCADOLIVRE_REDIRECT_URI ?? '',
      code_verifier: codeVerifier,
    }),
    signal: AbortSignal.timeout(15000),
  })

  if (!tokenRes.ok) {
    const errText = await tokenRes.text()
    logIntegration('token_exchange_failed', { level: 'error', provider: 'mercadolivre', code: 'INT-PROVIDER-001', message: `Token exchange failed: ${tokenRes.status}`, data: { body: errText.slice(0, 300) } })
    return NextResponse.redirect(new URL('/integracoes?error=token_exchange', req.url))
  }

  const tokens = await tokenRes.json() as MercadoLivreOAuthTokenResponse
  if (!tokens.access_token || !tokens.refresh_token || typeof tokens.expires_in !== 'number' || !tokens.user_id) {
    return NextResponse.redirect(new URL('/integracoes?error=invalid_token_payload', req.url))
  }

  const userId = String(tokens.user_id)
  const expiresAt = expiresAtFromNow(tokens.expires_in)

  // Fetch user/seller info
  let sellerNickname = ''
  try {
    const userRes: Response = await fetch(`https://api.mercadolibre.com/users/${userId}`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      signal: AbortSignal.timeout(15000),
    })
    if (userRes.ok) {
      const userInfo = await userRes.json() as MercadoLivreUserProfile
      sellerNickname = userInfo.nickname || userInfo.first_name || ''
    }
  } catch (error: unknown) {
    logIntegration('user_info_failed', { level: 'error', provider: 'mercadolivre', message: String(error) })
  }

  // Save integration — delete first then insert to avoid constraint issues
  await createAdminClient()
    .from('workspace_integrations')
    .delete()
    .eq('workspace_id', workspaceId)
    .eq('provider', 'mercadolivre')

  // ── Encrypt tokens before DB write ──
  let encAccessToken: string
  let encRefreshToken: string
  try {
    encAccessToken = encryptToken(tokens.access_token)
    encRefreshToken = encryptToken(tokens.refresh_token)
  } catch {
    return NextResponse.redirect(
      integrationErrorRedirect(req.nextUrl.origin, '/integracoes', INT_CONFIG_001_ENCRYPTION_KEY, { provider: 'mercadolivre' }),
    )
  }

  const { error: saveErr } = await createAdminClient()
    .from('workspace_integrations')
    .insert({
      workspace_id: workspaceId,
      provider: 'mercadolivre',
      status: 'connected_ready',
      access_token: encAccessToken,
      account_id: userId,
      account_name: sellerNickname,
      metadata: {
        access_token: encAccessToken,
        refresh_token: encRefreshToken,
        expires_at: expiresAt,
        seller_id: userId,
        seller_nickname: sellerNickname,
      },
      updated_at: new Date().toISOString(),
    })

  if (saveErr) {
    logIntegration('db_upsert_failed', { level: 'error', provider: 'mercadolivre', message: `Save failed: ${saveErr.message ?? JSON.stringify(saveErr)}` })
    return NextResponse.redirect(new URL('/integracoes?error=save_failed', req.url))
  }

  // Delete pending row
  await createAdminClient()
    .from('workspace_integrations')
    .delete()
    .eq('workspace_id', workspaceId)
    .eq('provider', 'mercadolivre_pending')

  return NextResponse.redirect(new URL('/integracoes?success=mercadolivre', req.url))
}
