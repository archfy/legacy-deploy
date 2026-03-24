import { env } from '@/lib/env'
import { encryptToken, assertEncryptionReady } from '@/lib/integrations/token-crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  INT_CONFIG_001_ENCRYPTION_KEY,
  INT_CONFIG_003_OAUTH_CREDENTIALS,
  INT_PROVIDER_001_TOKEN_EXCHANGE,
  INT_PROVIDER_002_API_ERROR,
  integrationErrorRedirect,
} from '@/lib/integrations/errors'
import { logIntegration } from '@/lib/integrations/observability'

function expiresAtFromNow(seconds: number) {
  return new Date(new Date().getTime() + seconds * 1000).toISOString()
}

export async function GET(req: NextRequest) {
  try { assertEncryptionReady() } catch { return NextResponse.redirect(integrationErrorRedirect(req.nextUrl.origin, '/integracoes', INT_CONFIG_001_ENCRYPTION_KEY, { provider: 'config_check' })) }
  const origin = req.nextUrl.origin
  const errRedirect = (err: Parameters<typeof integrationErrorRedirect>[2], extra?: Record<string, unknown>) =>
    NextResponse.redirect(integrationErrorRedirect(origin, '/integracoes', err, extra))

  const code = req.nextUrl.searchParams.get('code')
  const workspaceId = req.nextUrl.searchParams.get('state')

  if (!code || !workspaceId) {
    return NextResponse.redirect(`${origin}/integracoes?error=missing_params`)
  }

  if (!env.FACEBOOK_APP_ID || !env.FACEBOOK_APP_SECRET) {
    return errRedirect(INT_CONFIG_003_OAUTH_CREDENTIALS, { provider: 'meta_ads' })
  }

  try {
    const tokenRes = await fetch(
      `https://graph.facebook.com/v21.0/oauth/access_token?` +
      `client_id=${env.FACEBOOK_APP_ID ?? ''}` +
      `&redirect_uri=${encodeURIComponent(origin + '/api/integrations/meta/callback')}` +
      `&client_secret=${env.FACEBOOK_APP_SECRET ?? ''}` +
      `&code=${code}`
      , { signal: AbortSignal.timeout(15000) })
    const tokenData = await tokenRes.json()

    if (tokenData.error) {
      return errRedirect(INT_PROVIDER_001_TOKEN_EXCHANGE, { provider: 'meta_ads', detail: tokenData.error })
    }

    const longTokenRes = await fetch(
      `https://graph.facebook.com/v21.0/oauth/access_token?` +
      `grant_type=fb_exchange_token` +
      `&client_id=${env.FACEBOOK_APP_ID ?? ''}` +
      `&client_secret=${env.FACEBOOK_APP_SECRET ?? ''}` +
      `&fb_exchange_token=${tokenData.access_token}`
      , { signal: AbortSignal.timeout(15000) })
    const longTokenData = await longTokenRes.json()
    const accessToken = longTokenData.access_token || tokenData.access_token
    const expiresIn = longTokenData.expires_in || 5184000

    const accountsRes = await fetch(
      `https://graph.facebook.com/v21.0/me/adaccounts?fields=id,name,account_id,currency&access_token=${accessToken}`
      , { signal: AbortSignal.timeout(15000) })
    const accountsData = await accountsRes.json()
    const firstAccount = accountsData.data?.[0]

    let igUserId: string | null = null
    try {
      const pagesRes = await fetch(
        `https://graph.facebook.com/v21.0/me/accounts?access_token=${accessToken}`
        , { signal: AbortSignal.timeout(15000) })
      const pagesData = await pagesRes.json()
      for (const page of (pagesData.data || [])) {
        const igRes = await fetch(
          `https://graph.facebook.com/v21.0/${page.id}?fields=instagram_business_account&access_token=${accessToken}`
          , { signal: AbortSignal.timeout(15000) })
        const igData = await igRes.json()
        if (igData.instagram_business_account?.id) {
          igUserId = igData.instagram_business_account.id
          break
        }
      }
    } catch (igErr) {
      logIntegration('ig_fetch_failed', { level: 'warn', provider: 'meta_ads', message: 'IG Business Account fetch failed (non-fatal)', data: { detail: String(igErr) } })
    }

    let encryptedToken: string
    try {
      encryptedToken = encryptToken(accessToken)
    } catch {
      return errRedirect(INT_CONFIG_001_ENCRYPTION_KEY, { provider: 'meta_ads' })
    }

    await createAdminClient().from('workspace_integrations').upsert({
      workspace_id: workspaceId,
      provider: 'meta_ads',
      access_token: encryptedToken,
      token_expires_at: expiresAtFromNow(expiresIn),
      account_id: firstAccount?.account_id || null,
      account_name: firstAccount?.name || null,
      status: 'connected_ready',
      metadata: {
        accounts: accountsData.data || [],
        currency: firstAccount?.currency || 'BRL',
        ig_user_id: igUserId,
      },
      updated_at: new Date().toISOString(),
    }, { onConflict: 'workspace_id,provider' })

    return NextResponse.redirect(`${origin}/integracoes?meta=connected`)
  } catch (err) {
    return errRedirect(INT_PROVIDER_002_API_ERROR, {
      provider: 'meta_ads',
      detail: err instanceof Error ? err.message : String(err),
    })
  }
}
