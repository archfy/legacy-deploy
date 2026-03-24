// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/providers/fetch.ts
// Unified provider fetch — registry-driven, resolves + decrypts credentials
// from Block 1, delegates to platform adapter via registry.
// ═══════════════════════════════════════════════════════════════════════

import { fetchIntegrationForFetch } from '../db'
import { decryptToken, isEncryptionEnabled } from '@/lib/integrations/token-crypto'
import { getProvider, getProviderIntegrationKey, getRequiredMetadata, isProviderEligible } from './registry'
import './init' // registers all adapters
import type { ProviderFetchResult } from '../capture/types'
import { logScan } from '../scan-observability'


/**
 * Resolve access token: decrypt if encrypted, fallback to metadata.
 */
function resolveAccessToken(
  credentialsEncrypted: string | null | undefined,
  metadata: Record<string, unknown>,
): string | null {
  if (credentialsEncrypted && typeof credentialsEncrypted === 'string' && credentialsEncrypted.length > 0) {
    if (isEncryptionEnabled()) {
      try { return decryptToken(credentialsEncrypted) }
      catch (err) {
        logScan('social_scan_failed', { level: 'error', data: { reason: 'decrypt_failed', error: err instanceof Error ? err.message : String(err) } })
        return null
      }
    }
    return credentialsEncrypted
  }
  if (metadata.access_token && typeof metadata.access_token === 'string') return metadata.access_token
  return null
}

/**
 * Fetch posts via registry-resolved provider adapter.
 */
export async function fetchFromProvider(
  workspaceId: string,
  platform: string,
  opts: { cursor?: string; limit?: number } = {},
): Promise<ProviderFetchResult> {
  const adapter = getProvider(platform)
  if (!adapter) {
    logScan('social_scan_skipped', { workspace_id: workspaceId, data: { platform, reason: 'unsupported_platform' } })
    return { posts: [], next_cursor: null, has_more: false }
  }

  if (!isProviderEligible(platform)) {
    logScan('social_scan_skipped', { workspace_id: workspaceId, data: { platform, reason: 'provider_not_eligible' } })
    return { posts: [], next_cursor: null, has_more: false }
  }

  const integrationKey = getProviderIntegrationKey(platform)

  const { data: integration } = await fetchIntegrationForFetch(workspaceId, integrationKey)

  if (!integration) {
    logScan('social_scan_failed', { workspace_id: workspaceId, data: { platform, reason: 'no_integration' } })
    return { posts: [], next_cursor: null, has_more: false }
  }

  const creds = integration as Record<string, unknown>
  const metadata = (creds.metadata ?? {}) as Record<string, unknown>

  const accessToken = resolveAccessToken(creds.credentials_encrypted as string | null, metadata)
  if (!accessToken) {
    logScan('social_scan_failed', { workspace_id: workspaceId, data: { platform, reason: 'no_access_token' } })
    return { posts: [], next_cursor: null, has_more: false }
  }

  // Resolve user ID from metadata using registry-defined required keys
  const requiredKeys = getRequiredMetadata(platform)
  let userId = ''
  for (const key of requiredKeys) {
    if (metadata[key] && typeof metadata[key] === 'string') { userId = metadata[key] as string; break }
  }
  // Fallback to common keys
  if (!userId) userId = (metadata.account_id ?? '') as string
  if (!userId) {
    logScan('social_scan_failed', { workspace_id: workspaceId, data: { platform, reason: 'no_user_id', required: requiredKeys } })
    return { posts: [], next_cursor: null, has_more: false }
  }

  const result = await adapter.fetchPosts(accessToken, userId, { cursor: opts.cursor, limit: opts.limit })

  // Enrich posts with username from metadata (TikTok API doesn't return it per-post)
  const usernameFromMeta = (metadata.tiktok_username ?? metadata.username ?? metadata.display_name ?? null) as string | null
  if (usernameFromMeta) {
    for (const post of result.posts) {
      if (!post.username) post.username = usernameFromMeta
    }
  }

  return result
}
