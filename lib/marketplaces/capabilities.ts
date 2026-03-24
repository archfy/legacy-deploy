// ═══════════════════════════════════════════════════════════════════════
// lib/marketplaces/capabilities.ts
// ═══════════════════════════════════════════════════════════════════════
// Capability matrix: what each marketplace can do per subdomain.
// Derived from the registry — no standalone lists.
// ═══════════════════════════════════════════════════════════════════════

import { MARKETPLACE_IDS, SUBDOMAINS, type MarketplaceId, type Subdomain, type CapabilityMode } from './types'
import { MARKETPLACE_REGISTRY } from './marketplace-registry'

/** Full NxM capability matrix */
export const CAPABILITY_MATRIX: Record<MarketplaceId, Record<Subdomain, CapabilityMode>> = Object.fromEntries(
  MARKETPLACE_IDS.map((id) => [id, MARKETPLACE_REGISTRY[id].capabilities]),
) as Record<MarketplaceId, Record<Subdomain, CapabilityMode>>

/** Check if a marketplace has a specific capability mode for a subdomain */
export function hasCapability(marketplace: MarketplaceId, subdomain: Subdomain, mode?: CapabilityMode): boolean {
  const cap = CAPABILITY_MATRIX[marketplace][subdomain]
  if (mode) return cap === mode
  return cap !== 'none'
}

/** Get all marketplaces that support a given subdomain (any mode except 'none') */
export function getMarketplacesWithSubdomain(subdomain: Subdomain): MarketplaceId[] {
  return MARKETPLACE_IDS.filter((id) => CAPABILITY_MATRIX[id][subdomain] !== 'none')
}

/** Get all marketplaces that have auto data for a subdomain */
export function getAutoMarketplacesForSubdomain(subdomain: Subdomain): MarketplaceId[] {
  return MARKETPLACE_IDS.filter((id) => CAPABILITY_MATRIX[id][subdomain] === 'auto')
}

/** Get all marketplaces that require manual entry for a subdomain */
export function getManualMarketplacesForSubdomain(subdomain: Subdomain): MarketplaceId[] {
  return MARKETPLACE_IDS.filter((id) => CAPABILITY_MATRIX[id][subdomain] === 'manual')
}

/** Total cells in the matrix */
export const MATRIX_CELL_COUNT = MARKETPLACE_IDS.length * SUBDOMAINS.length
