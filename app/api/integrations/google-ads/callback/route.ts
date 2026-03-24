import { env } from '@/lib/env'
import { encryptToken, assertEncryptionReady } from '@/lib/integrations/token-crypto'
import {
  INT_CONFIG_001_ENCRYPTION_KEY,
  integrationErrorRedirect,
} from '@/lib/integrations/errors'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getErrorMessage } from '@/lib/error-utils'
import { logIntegration } from '@/lib/integrations/observability'
import type {
  GoogleAccessibleCustomersResponse,
  GoogleAccountSummaryResponse,
  GoogleCustomerAccount,
  GoogleCustomerDetail,
  GoogleGaqlResponse,
  GoogleOAuthTokenResponse,
} from '@/lib/types/external-apis'

function expiresAtFromNow(seconds: number) {
  return new Date(new Date().getTime() + seconds * 1000).toISOString()
}

export async function GET(req: NextRequest) {
  try { assertEncryptionReady() } catch { return NextResponse.redirect(integrationErrorRedirect(req.nextUrl.origin, '/integracoes', INT_CONFIG_001_ENCRYPTION_KEY, { provider: 'config_check' })) }
  const code = req.nextUrl.searchParams.get('code')
  const workspaceId = req.nextUrl.searchParams.get('state')

  if (!code || !workspaceId) {
    return NextResponse.redirect(`${req.nextUrl.origin}/integracoes?error=missing_params`)
  }

  try {
    // 1. Exchange code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_ADS_CLIENT_ID ?? '',
        client_secret: env.GOOGLE_ADS_CLIENT_SECRET ?? '',
        redirect_uri: `${req.nextUrl.origin}/api/integrations/google-ads/callback`,
        grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(15000),
    })
    const tokenText = await tokenRes.text()
    let tokenData: GoogleOAuthTokenResponse
    try { tokenData = JSON.parse(tokenText) } catch {
      logIntegration('unknown_event', { level: 'error', provider: 'google_ads', message: `unknown_event` })
      return NextResponse.redirect(`${req.nextUrl.origin}/integracoes?error=token_parse`)
    }

    if (tokenData.error) {
      logIntegration('unknown_event', { level: 'error', provider: 'google_ads', message: `unknown_event` })
      return NextResponse.redirect(`${req.nextUrl.origin}/integracoes?error=oauth_failed`)
    }

    const accessToken = tokenData.access_token
    if (!accessToken) {
      logIntegration('unknown_event', { level: 'error', provider: 'google_ads', message: `unknown_event` })
      return NextResponse.redirect(`${req.nextUrl.origin}/integracoes?error=oauth_failed`)
    }
    const mccId = env.GOOGLE_ADS_MCC_ID ?? ''
    // Token exchanged successfully

    // 2. List accessible customers
    const accounts: GoogleCustomerAccount[] = []
    const customersRes = await fetch(
      'https://googleads.googleapis.com/v23/customers:listAccessibleCustomers',
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'developer-token': env.GOOGLE_ADS_DEVELOPER_TOKEN ?? '',
        },
        signal: AbortSignal.timeout(15000),
      }
    )
    const customersText = await customersRes.text()

    let resourceNames: string[] = []
    try {
      const customersData = JSON.parse(customersText) as GoogleAccessibleCustomersResponse
      resourceNames = customersData.resourceNames ?? []
      if (customersData.error) {
        logIntegration('unknown_event', { level: 'error', provider: 'google_ads', message: `unknown_event` })
      }
    } catch {
      logIntegration('unknown_event', { level: 'error', provider: 'google_ads', message: `unknown_event` })
    }

    // 3. Try to get details using MCC as login-customer-id
    for (const rn of resourceNames.slice(0, 10)) {
      const customerId = rn.replace('customers/', '')
      const loginId = mccId || customerId
      try {
        const detailRes = await fetch(
          `https://googleads.googleapis.com/v23/customers/${customerId}`,
          {
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'developer-token': env.GOOGLE_ADS_DEVELOPER_TOKEN ?? '',
              'login-customer-id': loginId,
            },
            signal: AbortSignal.timeout(15000),
          }
        )
        const detailText = await detailRes.text()
        if (detailRes.ok) {
          const detail = JSON.parse(detailText) as GoogleCustomerDetail
          accounts.push({
            customer_id: customerId,
            name: detail.descriptiveName || `Account ${customerId}`,
            currency: detail.currencyCode || 'BRL',
            is_manager: detail.manager || false,
          })
        }
      } catch (error: unknown) {
        logIntegration('unknown_event', { level: 'error', provider: 'google_ads', message: String(error) })
      }
    }

    // 4. If MCC found but no sub-accounts, try GAQL to list child accounts
    if (mccId && accounts.length <= 1) {
      try {
        const gaqlRes = await fetch(
          `https://googleads.googleapis.com/v23/customers/${mccId}/googleAds:search`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'developer-token': env.GOOGLE_ADS_DEVELOPER_TOKEN ?? '',
              'login-customer-id': mccId,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              query: `SELECT customer_client.id, customer_client.descriptive_name, customer_client.currency_code, customer_client.manager FROM customer_client WHERE customer_client.status = 'ENABLED'`,
            }),
            signal: AbortSignal.timeout(15000),
          }
        )
        const gaqlText = await gaqlRes.text()
        if (gaqlRes.ok) {
          const gaqlData = JSON.parse(gaqlText) as GoogleGaqlResponse
          const results = gaqlData.results ?? []
          for (const r of results) {
            const cc = r.customerClient
            const customerId = cc?.id?.toString()
            if (cc && customerId && !accounts.find((account) => account.customer_id === customerId)) {
              accounts.push({
                customer_id: customerId,
                name: cc.descriptiveName || `Account ${cc.id}`,
                currency: cc.currencyCode || 'BRL',
                is_manager: cc.manager || false,
              })
            }
          }
        }
      } catch (error: unknown) {
        logIntegration('unknown_event', { level: 'error', provider: 'google_ads', message: String(error) })
      }
    }

    const firstAccount = accounts.find((account) => !account.is_manager) || accounts[0]

    // 5. Try to list GA4 properties (analytics.readonly scope)
    const ga4Properties: { property_id: string; display_name: string; account_name: string }[] = []
    let ga4Connected = false
    logIntegration('ga4_callback_debug_log', { provider: 'google_ads', message: `ga4_callback_debug_log` })
    logIntegration('ga4_callback_debug_log', { provider: 'google_ads', message: `ga4_callback_debug_log` })
    try {
      const ga4Res = await fetch(
        'https://analyticsadmin.googleapis.com/v1beta/accountSummaries',
        { headers: { 'Authorization': `Bearer ${accessToken}` }, signal: AbortSignal.timeout(15000) }
      )
      logIntegration('ga4_callback_debug_log', { provider: 'google_ads', message: `ga4_callback_debug_log` })
      if (ga4Res.ok) {
        const ga4Data = await ga4Res.json() as GoogleAccountSummaryResponse
        logIntegration('ga4_callback_debug_log', { provider: 'google_ads', message: `ga4_callback_debug_log` })
        ga4Connected = true
        for (const acct of ga4Data.accountSummaries ?? []) {
          for (const prop of acct.propertySummaries ?? []) {
            ga4Properties.push({
              property_id: prop.property?.replace('properties/', '') || '',
              display_name: prop.displayName || 'Unknown',
              account_name: acct.displayName || 'Unknown',
            })
          }
        }
        logIntegration('ga4_callback_debug_log', { provider: 'google_ads', message: `ga4_callback_debug_log` })
      } else {
        const errText = await ga4Res.text()
        logIntegration('ga4_callback_debug_error', { level: 'error', provider: 'google_ads', message: errText })
      }
    } catch (error: unknown) {
      logIntegration('ga4_callback_debug_error', { level: 'error', provider: 'google_ads', message: String(error) })
    }
    logIntegration('ga4_callback_debug_log', { provider: 'google_ads', message: `ga4_callback_debug_log` })

    // Auto-select first property (or only property)
    const ga4PropertyId = ga4Properties.length > 0 ? ga4Properties[0].property_id : null
    const ga4PropertyName = ga4Properties.length > 0 ? ga4Properties[0].display_name : null

    // ── Encrypt tokens before DB write ──
    let encryptedAccess: string
    let encryptedRefresh: string | null = null
    try {
      encryptedAccess = encryptToken(accessToken)
      if (tokenData.refresh_token) encryptedRefresh = encryptToken(tokenData.refresh_token)
    } catch {
      return NextResponse.redirect(
        integrationErrorRedirect(req.nextUrl.origin, '/integracoes', INT_CONFIG_001_ENCRYPTION_KEY, { provider: 'google_ads' }),
      )
    }

    await createAdminClient().from('workspace_integrations').upsert({
      workspace_id: workspaceId,
      provider: 'google_ads',
      access_token: encryptedAccess,
      refresh_token: encryptedRefresh,
      token_expires_at: expiresAtFromNow(tokenData.expires_in || 3600),
      account_id: firstAccount?.customer_id || null,
      account_name: firstAccount?.name || null,
      status: firstAccount ? 'connected_ready' : 'connected_unconfigured',
      metadata: {
        accounts,
        currency: firstAccount?.currency || 'BRL',
        ga4_connected: ga4Connected,
        ga4_properties: ga4Properties,
        ga4_property_id: ga4PropertyId,
        ga4_property_name: ga4PropertyName,
      },
      updated_at: new Date().toISOString(),
    }, { onConflict: 'workspace_id,provider' })

    return NextResponse.redirect(`${req.nextUrl.origin}/integracoes?google=connected`)
  } catch (error: unknown) {
    logIntegration('callback_error', { level: 'error', provider: 'google_ads', message: getErrorMessage(error) })
    return NextResponse.redirect(`${req.nextUrl.origin}/integracoes?error=callback_failed`)
  }
}
