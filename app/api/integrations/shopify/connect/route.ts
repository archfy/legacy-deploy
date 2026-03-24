import { encryptToken, assertEncryptionReady } from '@/lib/integrations/token-crypto'
import {
  INT_CONFIG_001_ENCRYPTION_KEY,
  integrationErrorResponse,
} from '@/lib/integrations/errors'
import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseBody, schemas } from '@/lib/api-schemas'
import { getErrorMessage } from '@/lib/error-utils'
import { safeErrorMessage } from '@/lib/security'

export async function POST(req: NextRequest) {
  try { assertEncryptionReady() } catch { return integrationErrorResponse(INT_CONFIG_001_ENCRYPTION_KEY, 500, { provider: 'config_check' }) }
  // ── Validate input ──
  const parsed = await parseBody(req, schemas.shopifyConnect)
  if (parsed.error) return parsed.error
  const { workspace_id, domain, access_token } = parsed.data

  // ── Auth guard ──
  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const supabase = createAdminClient()

  // ── SSRF protection: ensure domain is a valid Shopify store ──
  const stripped = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase().trim()
  const cleanDomain = stripped.endsWith('.myshopify.com')
    ? stripped
    : `${stripped}.myshopify.com`

  // Block IPs, localhost, internal domains, and non-Shopify hosts
  if (
    !cleanDomain.endsWith('.myshopify.com') ||
    /^\d{1,3}(\.\d{1,3}){3}/.test(cleanDomain) ||
    /^(localhost|127\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|169\.254\.|0\.)/.test(cleanDomain) ||
    cleanDomain.includes('..') ||
    cleanDomain.includes('@') ||
    /[\s\\]/.test(cleanDomain)
  ) {
    return NextResponse.json(
      { error: 'Domínio inválido. Use o formato: sua-loja.myshopify.com' },
      { status: 400 },
    )
  }

  // Test connection
  try {
    const shopRes = await fetch(
      `https://${cleanDomain}/admin/api/2024-01/shop.json`,
      {
        headers: { 'X-Shopify-Access-Token': access_token },
        signal: AbortSignal.timeout(10000),
      },
    )

    if (!shopRes.ok) {
      const errText = await shopRes.text()
      logIntegration('connect_test_failed', { level: 'warn', provider: 'shopify', message: `Shopify API test failed: ${shopRes.status}`, data: { body: errText.slice(0, 300) } })
      return NextResponse.json(
        { error: `Falha ao conectar: ${shopRes.status}. Verifique domínio e token.` },
        { status: 400 },
      )
    }

    const shopData = await shopRes.json() as { shop?: { name?: string } }
    const shopName = shopData.shop?.name || cleanDomain

    // ── Encrypt token before DB write ──
    let encryptedToken: string
    try {
      encryptedToken = encryptToken(access_token)
    } catch {
      return integrationErrorResponse(INT_CONFIG_001_ENCRYPTION_KEY, 500, { provider: 'shopify' })
    }

    // Save integration
    const { error: upsertError } = await supabase
      .from('workspace_integrations')
      .upsert(
        {
          workspace_id,
          provider: 'shopify',
          access_token: encryptedToken,
          account_id: cleanDomain,
          account_name: shopName,
          status: 'connected_ready',
          metadata: { connected_via: 'token' },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'workspace_id,provider' },
      )

    if (upsertError) {
      logIntegration('db_upsert_failed', { level: 'error', provider: 'shopify', workspace_id: auth.workspaceId, message: upsertError.message })
      return NextResponse.json({ error: safeErrorMessage(upsertError) }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      shop_name: shopName,
      domain: cleanDomain,
    })
  } catch (error: unknown) {
    const message = getErrorMessage(error)
    logIntegration('connect_error', { level: 'error', provider: 'shopify', workspace_id: auth.workspaceId, message })
    return NextResponse.json(
      { error: `Erro ao conectar: ${message}` },
      { status: 500 },
    )
  }
}
