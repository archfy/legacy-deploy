import { env } from '@/lib/env'
import { SYNCABLE_STATUSES } from '@/lib/integrations/status-model'
import { decryptToken, encryptToken, assertEncryptionReady } from '@/lib/integrations/token-crypto'
import { PROVIDER_REGISTRY } from '@/lib/integrations/provider-registry'
import { createClient } from '@supabase/supabase-js'
import type { AppDatabase, WorkspaceIntegration } from '@/lib/types/app-database'
import { logIntegration } from '@/lib/integrations/observability'

/** Provider ID from the registry — single reference point for this module. */
const ML_PROVIDER = PROVIDER_REGISTRY.mercadolivre.provider_id

const adminSupabase = createClient<AppDatabase>(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
)

function nowMs(): number {
  return new Date().getTime()
}

function expiresAtFromNow(seconds: number): string {
  return new Date(nowMs() + seconds * 1000).toISOString()
}

type MercadoLivreTokenMetadata = {
  access_token?: string
  refresh_token?: string
  expires_at?: string
}

type MercadoLivreTokenResponse = {
  access_token?: string
  refresh_token?: string
  expires_in?: number
}

export async function getMlToken(workspaceId: string): Promise<string> {
  assertEncryptionReady()

  const { data: integration, error } = await adminSupabase
    .from('workspace_integrations')
    .select('metadata')
    .eq('workspace_id', workspaceId)
    .eq('provider', ML_PROVIDER)
    .in('status', [...SYNCABLE_STATUSES])
    .single()

  if (error || !integration) {
    throw new Error('Mercado Livre integration not found')
  }

  const typedIntegration = integration as Pick<WorkspaceIntegration, 'metadata'>
  const meta = (typedIntegration.metadata ?? {}) as MercadoLivreTokenMetadata
  if (!meta.access_token || !meta.refresh_token || !meta.expires_at) {
    throw new Error('Mercado Livre integration missing token metadata')
  }
  // Decrypt tokens at read boundary (no-op if not encrypted)
  const accessToken = decryptToken(meta.access_token)
  const refreshToken = decryptToken(meta.refresh_token)
  const expiresAt = new Date(meta.expires_at).getTime()
  const now = nowMs()
  const TEN_MINUTES = 10 * 60 * 1000

  // Token still valid
  if (expiresAt - now > TEN_MINUTES) {
    return accessToken
  }

  // Refresh token
  logIntegration('ml_token_refresh_started', { provider: 'mercadolivre', workspace_id: workspaceId })

  const res: Response = await fetch('https://api.mercadolibre.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      grant_type: 'refresh_token',
      client_id: env.MERCADOLIVRE_CLIENT_ID ?? '',
      client_secret: env.MERCADOLIVRE_CLIENT_SECRET ?? '',
      refresh_token: refreshToken,
    }),
  })

  if (!res.ok) {
    const errText = await res.text()
    logIntegration('ml_token_refresh_failed', { level: 'error', provider: 'mercadolivre', workspace_id: workspaceId, message: `${res.status}: ${errText.slice(0, 200)}` })
    throw new Error(`ML token refresh failed: ${res.status}`)
  }

  const tokens = await res.json() as MercadoLivreTokenResponse
  if (!tokens.access_token || !tokens.refresh_token || !tokens.expires_in) {
    throw new Error('ML token refresh failed: incomplete token response')
  }
  const newExpiresAt = expiresAtFromNow(tokens.expires_in)

  await adminSupabase
    .from('workspace_integrations')
    .update({
      metadata: {
        ...meta,
        access_token: encryptToken(tokens.access_token),
        refresh_token: encryptToken(tokens.refresh_token),
        expires_at: newExpiresAt,
      },
      updated_at: new Date().toISOString(),
    })
    .eq('workspace_id', workspaceId)
    .eq('provider', ML_PROVIDER)

  logIntegration('ml_token_refresh_succeeded', { provider: 'mercadolivre', workspace_id: workspaceId })
  return tokens.access_token
}
