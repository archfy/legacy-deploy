// ═══════════════════════════════════════════════════════════════════════
// lib/integrations/token-refresh.ts
// Centralized Google OAuth2 token refresh.
// Single source of truth — replaces 4 duplicate implementations across
// ga4/properties, ga4/sync, google-ads/sync, and cron/sync-metrics.
//
// GAP F7 — DRY token refresh.
// ═══════════════════════════════════════════════════════════════════════

import { env } from '@/lib/env'
import { createAdminClient } from '@/lib/supabase/admin'
import { logIntegration } from './observability'
import type { GoogleOAuthTokenResponse } from '@/lib/types/external-apis'

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const TOKEN_REFRESH_TIMEOUT_MS = 10_000

// ── Shared helper: ISO timestamp N seconds from now ─────────────────

export function expiresAtFromNow(seconds: number): string {
  return new Date(Date.now() + seconds * 1000).toISOString()
}

// ── Core types ──────────────────────────────────────────────────────

export type TokenRefreshInput = {
  workspace_id: string
  provider: 'google_ads' | 'ga4'
  access_token: string | null
  refresh_token: string | null
  token_expires_at: string | null
}

export type TokenRefreshOpts = {
  /** Optional: transform the token before persisting (e.g. encrypt for cron). */
  transformBeforePersist?: (plainToken: string) => string
  /** Optional: use a custom Supabase client (e.g. cron uses its own). */
  supabaseClient?: ReturnType<typeof createAdminClient>
}

export type TokenRefreshResult =
  | { ok: true; access_token: string }
  | { ok: false; reason: 'still_valid_but_missing' | 'no_refresh_token' | 'refresh_failed'; error?: string }

// ── Core function ───────────────────────────────────────────────────

/**
 * Returns a valid Google access token. If current token is still valid,
 * returns it. Otherwise exchanges refresh_token for a new one,
 * persists to workspace_integrations, and returns the fresh token.
 *
 * Timeout: 10s. Observability via logIntegration.
 *
 * @param input  - workspace_id, provider, current tokens
 * @param opts   - optional transformBeforePersist (for encrypt) and custom supabase client
 */
export async function refreshGoogleToken(
  input: TokenRefreshInput,
  opts?: TokenRefreshOpts,
): Promise<TokenRefreshResult> {
  // ── 1. Token still valid? ──
  if (input.token_expires_at && new Date(input.token_expires_at) > new Date()) {
    if (input.access_token) return { ok: true, access_token: input.access_token }
    return { ok: false, reason: 'still_valid_but_missing' }
  }

  // ── 2. No refresh token? ──
  if (!input.refresh_token) {
    return { ok: false, reason: 'no_refresh_token' }
  }

  // ── 3. Exchange ──
  try {
    const res = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        refresh_token: input.refresh_token,
        client_id: env.GOOGLE_ADS_CLIENT_ID ?? '',
        client_secret: env.GOOGLE_ADS_CLIENT_SECRET ?? '',
        grant_type: 'refresh_token',
      }),
      signal: AbortSignal.timeout(TOKEN_REFRESH_TIMEOUT_MS),
    })

    const data = await res.json() as GoogleOAuthTokenResponse

    if (data.error || !data.access_token || typeof data.expires_in !== 'number') {
      const detail = typeof data.error === 'string' ? data.error : JSON.stringify(data.error ?? 'incomplete response')
      logIntegration('token_refresh_failed', {
        level: 'error', provider: input.provider,
        workspace_id: input.workspace_id,
        message: `Google token refresh failed: ${detail}`,
      })
      return { ok: false, reason: 'refresh_failed', error: detail }
    }

    // ── 4. Persist ──
    const tokenToPersist = opts?.transformBeforePersist
      ? opts.transformBeforePersist(data.access_token)
      : data.access_token

    const db = opts?.supabaseClient ?? createAdminClient()
    await db
      .from('workspace_integrations')
      .update({
        access_token: tokenToPersist,
        token_expires_at: expiresAtFromNow(data.expires_in),
      })
      .eq('workspace_id', input.workspace_id)
      .eq('provider', input.provider)

    logIntegration('token_refreshed', {
      provider: input.provider,
      workspace_id: input.workspace_id,
    })

    return { ok: true, access_token: data.access_token }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logIntegration('token_refresh_error', {
      level: 'error', provider: input.provider,
      workspace_id: input.workspace_id, message,
    })
    return { ok: false, reason: 'refresh_failed', error: message }
  }
}

/**
 * Convenience wrapper: given a workspace integration row,
 * returns a valid access token (refreshing if needed) or null.
 */
export async function getAccessToken(
  integration: { access_token?: string | null; refresh_token?: string | null; token_expires_at?: string | null; workspace_id: string; provider: string },
  opts?: TokenRefreshOpts,
): Promise<string | null> {
  // If token is still valid, return it
  if (integration.access_token && integration.token_expires_at && new Date(integration.token_expires_at) > new Date()) {
    return integration.access_token
  }

  // Try refresh
  if (!integration.refresh_token) return null

  const result = await refreshGoogleToken({
    access_token: integration.access_token ?? null,
    refresh_token: integration.refresh_token,
    token_expires_at: integration.token_expires_at ?? null,
    workspace_id: integration.workspace_id,
    provider: integration.provider as TokenRefreshInput['provider'],
  }, opts)

  return result.ok ? result.access_token : null
}
