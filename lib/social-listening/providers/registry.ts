// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/providers/registry.ts
// Provider registry — single source of truth for social capture providers.
// Maturity gating: cron/scan default to production-only unless
// SOCIAL_ENABLE_BETA_PROVIDERS=true.
// ═══════════════════════════════════════════════════════════════════════

import type { ProviderFetchResult } from '../capture/types'

export type ProviderMaturity = 'production' | 'beta' | 'stub'

export type ProviderAdapter = {
  id: string
  platform: string
  integrationProvider: string
  requiredMetadata: string[]
  maturity: ProviderMaturity
  fetchPosts: (accessToken: string, userId: string, opts: { cursor?: string; limit?: number }) => Promise<ProviderFetchResult>
  fetchComments?: (accessToken: string, postId: string, limit?: number) => Promise<Array<{ source_id: string; author_username: string; text: string; like_count: number; published_at: string; is_reply?: boolean; parent_id?: string | null }>>
}

const registry = new Map<string, ProviderAdapter>()

export function registerProvider(adapter: ProviderAdapter): void {
  registry.set(adapter.platform, adapter)
}

export function getProvider(platform: string): ProviderAdapter | null {
  return registry.get(platform) ?? null
}

export function getSupportedPlatforms(): string[] {
  return [...registry.keys()]
}

/** Returns only production-maturity providers. Used by cron/scheduler by default. */
export function getProductionProviders(): string[] {
  return [...registry.entries()]
    .filter(([, a]) => a.maturity === 'production')
    .map(([k]) => k)
}

/** Returns only beta-maturity providers. */
export function getBetaProviders(): string[] {
  return [...registry.entries()]
    .filter(([, a]) => a.maturity === 'beta')
    .map(([k]) => k)
}

/**
 * Returns providers eligible for scan/cron based on feature flag.
 * Default: production only.
 * With SOCIAL_ENABLE_BETA_PROVIDERS=true: production + beta.
 */
export function getEligibleProviders(): string[] {
  const betaEnabled = process.env.SOCIAL_ENABLE_BETA_PROVIDERS === 'true'
  return [...registry.entries()]
    .filter(([, a]) => a.maturity === 'production' || (betaEnabled && a.maturity === 'beta'))
    .map(([k]) => k)
}

/** Check if a provider is eligible for scan/cron (respects feature flag). */
export function isProviderEligible(platform: string): boolean {
  return getEligibleProviders().includes(platform)
}

export function getProviderIntegrationKey(platform: string): string {
  return registry.get(platform)?.integrationProvider ?? platform
}

export function getRequiredMetadata(platform: string): string[] {
  return registry.get(platform)?.requiredMetadata ?? []
}

export function getProviderMaturity(platform: string): ProviderMaturity | null {
  return registry.get(platform)?.maturity ?? null
}

// Legacy compat — kept for tests, aliased to getEligibleProviders
export function getOperationalPlatforms(): string[] {
  return getEligibleProviders()
}

export { registry }
