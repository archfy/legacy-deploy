import { env } from '@/lib/env'
import { encryptToken, assertEncryptionReady } from '@/lib/integrations/token-crypto'
import {
  INT_CONFIG_001_ENCRYPTION_KEY,
  INT_CONFIG_002_YAMPI_CREDENTIALS,
  integrationErrorResponse,
} from '@/lib/integrations/errors'
import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseBody, schemas } from '@/lib/api-schemas'
import { getErrorMessage } from '@/lib/error-utils'
import { safeErrorMessage } from '@/lib/security'

const DEFAULT_ALIAS = 'denavita-vitaminas-e-suplementos-ltda'

function getYampiHeaders() {
  return {
    'User-Token': env.YAMPI_TOKEN ?? '',
    'User-Secret-Key': env.YAMPI_SECRET_KEY ?? '',
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    'User-Agent': 'BrandLegacy/1.0',
  }
}

export async function POST(req: NextRequest) {
  try { assertEncryptionReady() } catch { return integrationErrorResponse(INT_CONFIG_001_ENCRYPTION_KEY, 500, { provider: 'config_check' }) }
  // ── Validate input ──
  const parsed = await parseBody(req, schemas.yampiConnect)
  if (parsed.error) return parsed.error
  const { workspace_id, alias } = parsed.data

  // ── Auth guard ──
  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // Use provided alias or fall back to default for backwards compat
  const yampiAlias = (alias as string)?.trim() || DEFAULT_ALIAS

  // ── Fail-fast: check env vars ──
  if (!env.YAMPI_TOKEN || !env.YAMPI_SECRET_KEY) {
    return integrationErrorResponse(INT_CONFIG_002_YAMPI_CREDENTIALS, 500, { provider: 'yampi' })
  }

  try {
    // Test connection
    const testRes = await fetch(
      `https://api.yampi.io/v2/${yampiAlias}/orders?limit=1`,
      { headers: getYampiHeaders(), signal: AbortSignal.timeout(10000) },
    )

    if (!testRes.ok) {
      const errText = await testRes.text()
      logIntegration('connect_test_failed', { level: 'warn', provider: 'yampi', message: `Yampi API test failed: ${testRes.status}`, data: { body: errText.slice(0, 300) } })
      return NextResponse.json(
        { error: `Falha ao conectar Yampi: ${testRes.status}` },
        { status: 400 },
      )
    }

    // ── Encrypt token before DB write ──
    let encryptedToken: string
    try {
      encryptedToken = encryptToken(env.YAMPI_TOKEN ?? '')
    } catch {
      return integrationErrorResponse(INT_CONFIG_001_ENCRYPTION_KEY, 500, { provider: 'yampi' })
    }

    const supabase = createAdminClient()

    // Save integration
    const { error: upsertError } = await supabase
      .from('workspace_integrations')
      .upsert(
        {
          workspace_id: auth.workspaceId,
          provider: 'yampi',
          access_token: encryptedToken,
          account_id: yampiAlias,
          account_name: yampiAlias,
          status: 'connected_ready',
          metadata: { connected_via: 'env_token' },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'workspace_id,provider' },
      )

    if (upsertError) {
      logIntegration('db_upsert_failed', { level: 'error', provider: 'yampi', workspace_id: auth.workspaceId, message: upsertError.message })
      return NextResponse.json({ error: safeErrorMessage(upsertError) }, { status: 500 })
    }

    return NextResponse.json({ success: true, alias: yampiAlias })
  } catch (error: unknown) {
    const message = getErrorMessage(error)
    logIntegration('connect_error', { level: 'error', provider: 'yampi', workspace_id: auth.workspaceId, message })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
