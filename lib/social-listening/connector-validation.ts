// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/connector-validation.ts
// Deep connector readiness — capability-aware, status-aware, operation-aware.
// Uses Block 1: provider-registry, capabilities, status-model.
// ═══════════════════════════════════════════════════════════════════════

import { fetchIntegration } from './db'
import { decryptToken, isEncryptionEnabled } from '@/lib/integrations/token-crypto'
import type { ProviderId, IntegrationStatus } from '@/lib/integrations/types'
import { getProvider as getBlock1Provider, isValidProviderId } from '@/lib/integrations/provider-registry'
import { hasCapability } from '@/lib/integrations/capabilities'
import { getStatusSeverity, getStatusLabel, getStatusDescription } from '@/lib/integrations/status-model'
import { getProviderIntegrationKey, getRequiredMetadata, getProvider as getSocialProvider, getProviderMaturity, isProviderEligible } from './providers/registry'
import './providers/init'
import { logScan } from './scan-observability'


// ── Readiness model ──

export type SocialConnectorReadiness = {
  valid: boolean
  provider: string
  integration_provider: string
  can_fetch_posts: boolean
  can_fetch_comments: boolean
  can_incremental_sync: boolean
  requires_reconnect: boolean
  reason_code: string | null
  reason_human: string | null
  checks: {
    platform_registered: boolean
    platform_operational: boolean
    block1_provider_exists: boolean
    block1_has_sync_capability: boolean
    block1_has_oauth_capability: boolean
    integration_exists: boolean
    status_allows_scan: boolean
    status_severity: string | null
    has_credentials: boolean
    credentials_decryptable: boolean
    has_required_metadata: boolean
    token_not_expired: boolean
    shared_auth_resolved: boolean
  }
}

const BLANK_CHECKS: SocialConnectorReadiness['checks'] = {
  platform_registered: false,
  platform_operational: false,
  block1_provider_exists: false,
  block1_has_sync_capability: false,
  block1_has_oauth_capability: false,
  integration_exists: false,
  status_allows_scan: false,
  status_severity: null,
  has_credentials: false,
  credentials_decryptable: false,
  has_required_metadata: false,
  token_not_expired: false,
  shared_auth_resolved: false,
}

// Statuses that allow scanning
const SCAN_READY_STATUSES: IntegrationStatus[] = [
  'connected_ready', 'sync_ok', 'sync_error_transient', 'webhook_only',
]

function fail(
  provider: string,
  integrationProvider: string,
  code: string,
  human: string,
  checks: SocialConnectorReadiness['checks'],
  reconnect = false,
): SocialConnectorReadiness {
  logScan('social_connector_invalid', { data: { provider, code, checks } })
  return {
    valid: false, provider, integration_provider: integrationProvider,
    can_fetch_posts: false, can_fetch_comments: false, can_incremental_sync: false,
    requires_reconnect: reconnect, reason_code: code, reason_human: human, checks,
  }
}

/**
 * Deep validation: social platform → Block 1 provider → capability → status → credentials.
 */
export async function validateConnector(
  workspaceId: string,
  platform: string,
): Promise<SocialConnectorReadiness> {
  const integrationKey = getProviderIntegrationKey(platform)
  const checks = { ...BLANK_CHECKS }

  // ── 1. Social provider registered? ──
  const socialAdapter = getSocialProvider(platform)
  if (!socialAdapter) {
    return fail(platform, integrationKey, 'SL-READY-001', `Plataforma "${platform}" não é suportada pelo Social Listening.`, checks)
  }
  checks.platform_registered = true

  // ── 2. Social provider eligible for scan? (respects feature flag) ──
  const maturity = getProviderMaturity(platform)
  if (maturity === 'stub') {
    return fail(platform, integrationKey, 'SL-READY-002', `Provedor "${platform}" ainda está em desenvolvimento.`, checks)
  }
  if (!isProviderEligible(platform)) {
    return fail(platform, integrationKey, 'SL-READY-002B',
      `Provedor "${platform}" (${maturity}) não está habilitado para scan. Ative SOCIAL_ENABLE_BETA_PROVIDERS para incluir provedores beta.`,
      checks)
  }
  checks.platform_operational = true

  // ── 3. Block 1 provider exists in registry? ──
  if (!isValidProviderId(integrationKey)) {
    return fail(platform, integrationKey, 'SL-READY-003', `Provedor de integração "${integrationKey}" não existe no sistema.`, checks)
  }
  const block1Entry = getBlock1Provider(integrationKey as ProviderId)
  checks.block1_provider_exists = true

  // ── 4. Block 1 capabilities ──
  const provId = integrationKey as ProviderId
  checks.block1_has_sync_capability = hasCapability(provId, 'sync')
  checks.block1_has_oauth_capability = hasCapability(provId, 'oauth_callback')

  if (!checks.block1_has_sync_capability) {
    return fail(platform, integrationKey, 'SL-READY-004', `Provedor "${block1Entry.display_name}" não suporta sincronização de dados.`, checks)
  }

  // ── 5. Integration row exists? ──
  const { data } = await fetchIntegration(workspaceId, integrationKey)

  // Check shared_auth if primary not found
  let integration: Record<string, unknown> | null = null
  if (!data || (data as unknown[]).length === 0) {
    if (block1Entry.shared_auth_with) {
      const { data: shared } = await fetchIntegration(workspaceId, block1Entry.shared_auth_with as string)

      if (shared && (shared as unknown[]).length > 0) {
        integration = (shared as Array<Record<string, unknown>>)[0]
        checks.shared_auth_resolved = true
      }
    }

    if (!integration) {
      return fail(platform, integrationKey, 'SL-READY-005', `Integração "${block1Entry.display_name}" não conectada. Conecte primeiro em Integrações.`, checks, true)
    }
  } else {
    integration = (data as Array<Record<string, unknown>>)[0]
  }
  checks.integration_exists = true

  // ── 6. Status allows scan? ──
  const status = String(integration.status ?? 'not_connected') as IntegrationStatus
  checks.status_severity = getStatusSeverity(status)

  if (!SCAN_READY_STATUSES.includes(status)) {
    const label = getStatusLabel(status)
    const desc = getStatusDescription(status)
    const reconnect = status === 'token_expired' || status === 'sync_error_permanent' || status === 'not_connected'
    return fail(platform, integrationKey, 'SL-READY-006',
      `Integração "${block1Entry.display_name}" está em "${label}". ${desc}`,
      checks, reconnect)
  }
  checks.status_allows_scan = true

  // ── 7. Credentials exist? ──
  const credRaw = integration.credentials_encrypted
  if (!credRaw || (typeof credRaw === 'string' && credRaw.length === 0)) {
    return fail(platform, integrationKey, 'SL-READY-007', `Credenciais de "${block1Entry.display_name}" não encontradas. Reconecte.`, checks, true)
  }
  checks.has_credentials = true

  // ── 8. Credentials decryptable? ──
  if (isEncryptionEnabled() && typeof credRaw === 'string') {
    try { decryptToken(credRaw); checks.credentials_decryptable = true }
    catch {
      return fail(platform, integrationKey, 'SL-READY-008', `Credenciais corrompidas. Reconecte "${block1Entry.display_name}".`, checks, true)
    }
  } else {
    checks.credentials_decryptable = true
  }

  // ── 9. Required metadata per social provider? ──
  const metadata = (integration.metadata ?? {}) as Record<string, unknown>
  const required = getRequiredMetadata(platform)
  const missing = required.filter(key => !metadata[key])
  if (missing.length > 0) {
    return fail(platform, integrationKey, 'SL-READY-009',
      `Configuração incompleta: faltam ${missing.join(', ')} em "${block1Entry.display_name}".`,
      checks, true)
  }
  checks.has_required_metadata = true

  // ── 10. Token expiry? ──
  const expiresAt = integration.token_expires_at
  if (expiresAt && typeof expiresAt === 'string') {
    if (new Date(expiresAt).getTime() < Date.now()) {
      return fail(platform, integrationKey, 'SL-READY-010', `Token de "${block1Entry.display_name}" expirado. Reconecte.`, checks, true)
    }
  }
  checks.token_not_expired = true
  if (!checks.shared_auth_resolved) checks.shared_auth_resolved = true

  // ── Derive operation readiness ──
  const canPosts = checks.status_allows_scan && checks.has_credentials && checks.credentials_decryptable
  const canComments = canPosts && !!socialAdapter.fetchComments
  const canIncremental = canPosts && checks.block1_has_sync_capability

  return {
    valid: true,
    provider: platform,
    integration_provider: integrationKey,
    can_fetch_posts: canPosts,
    can_fetch_comments: canComments,
    can_incremental_sync: canIncremental,
    requires_reconnect: false,
    reason_code: null,
    reason_human: null,
    checks,
  }
}
