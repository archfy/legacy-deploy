// ═══════════════════════════════════════════════════════════════════════
// lib/marketplaces/marketplace-registry.ts
// ═══════════════════════════════════════════════════════════════════════
// Single source of truth for all marketplace metadata.
//
// Rules:
//   - MARKETPLACE_REGISTRY is the ONLY place marketplace config lives
//   - UI, routes, and API must derive from this registry
//   - Adding a marketplace = adding an entry here + nothing else
// ═══════════════════════════════════════════════════════════════════════

import {
  MARKETPLACE_IDS,
  type MarketplaceId,
  type MarketplaceEntry,
} from './types'

export const MARKETPLACE_REGISTRY: Record<MarketplaceId, MarketplaceEntry> = {
  mercadolivre: {
    id: 'mercadolivre',
    display_name: 'Mercado Livre',
    data_mode: 'auto',
    integration_provider: 'mercadolivre',
    capabilities: {
      orders: 'auto',
      inventory: 'auto',
      costs: 'auto',       // auto fees (commission, frete) + manual extras (ads, fulfillment)
      tax_config: 'none',  // ML taxes are embedded in auto fees
      claims: 'auto',
      consolidated: 'computed',
    },
    ui: {
      color: '#FFE600',
      text_color: '#2D3277',
      icon: 'ML',
      description: 'Pedidos, estoque, comissões, frete e reclamações sincronizados automaticamente.',
    },
    tables: {
      auto_orders: 'ml_orders',
      auto_inventory: 'ml_inventory',
      auto_claims: 'ml_claims',
      manual_metrics: 'marketplace_manual_metrics',
      manual_costs: 'ml_manual_costs',
    },
    rpcs: ['get_ml_metrics', 'get_ml_top_products'],
  },

  shopee: {
    id: 'shopee',
    display_name: 'Shopee',
    data_mode: 'coming_soon',
    integration_provider: null,
    capabilities: {
      orders: 'manual',
      inventory: 'none',
      costs: 'manual',
      tax_config: 'manual',
      claims: 'none',
      consolidated: 'computed',
    },
    ui: {
      color: '#EE4D2D',
      text_color: '#fff',
      icon: 'SP',
      description: 'Dados inseridos manualmente. Integração automática em breve.',
    },
    tables: {
      manual_metrics: 'marketplace_manual_metrics',
    },
    rpcs: [],
  },

  magalu: {
    id: 'magalu',
    display_name: 'Magalu',
    data_mode: 'coming_soon',
    integration_provider: null,
    capabilities: {
      orders: 'manual',
      inventory: 'none',
      costs: 'manual',
      tax_config: 'manual',
      claims: 'none',
      consolidated: 'computed',
    },
    ui: {
      color: '#0086FF',
      text_color: '#fff',
      icon: 'MG',
      description: 'Dados inseridos manualmente. Integração automática em breve.',
    },
    tables: {
      manual_metrics: 'marketplace_manual_metrics',
    },
    rpcs: [],
  },

  netshoes: {
    id: 'netshoes',
    display_name: 'Netshoes',
    data_mode: 'coming_soon',
    integration_provider: null,
    capabilities: {
      orders: 'manual',
      inventory: 'none',
      costs: 'manual',
      tax_config: 'manual',
      claims: 'none',
      consolidated: 'computed',
    },
    ui: {
      color: '#000000',
      text_color: '#fff',
      icon: 'NS',
      description: 'Dados inseridos manualmente. Integração automática em breve.',
    },
    tables: {
      manual_metrics: 'marketplace_manual_metrics',
    },
    rpcs: [],
  },

  tiktok_shop: {
    id: 'tiktok_shop',
    display_name: 'TikTok Shop',
    data_mode: 'manual',
    integration_provider: null,
    capabilities: {
      orders: 'manual',
      inventory: 'none',
      costs: 'manual',
      tax_config: 'manual',
      claims: 'none',
      consolidated: 'computed',
    },
    ui: {
      color: '#000000',
      text_color: '#69C9D0',
      icon: 'TK',
      description: 'Dados inseridos manualmente.',
    },
    tables: {
      manual_metrics: 'marketplace_manual_metrics',
    },
    rpcs: [],
  },
}

// ── Derived exports ──

export function getMarketplace(id: MarketplaceId): MarketplaceEntry {
  return MARKETPLACE_REGISTRY[id]
}

export function getAllMarketplaces(): MarketplaceEntry[] {
  return MARKETPLACE_IDS.map((id) => MARKETPLACE_REGISTRY[id])
}

export function getAutoMarketplaces(): MarketplaceEntry[] {
  return getAllMarketplaces().filter((m) => m.data_mode === 'auto')
}

export function getManualMarketplaces(): MarketplaceEntry[] {
  return getAllMarketplaces().filter((m) => m.data_mode === 'manual' || m.data_mode === 'coming_soon')
}

export function isValidMarketplaceId(value: string): value is MarketplaceId {
  return (MARKETPLACE_IDS as readonly string[]).includes(value)
}

/** Marketplace IDs that accept manual data entry */
export const MANUAL_MARKETPLACE_IDS = MARKETPLACE_IDS.filter(
  (id) => MARKETPLACE_REGISTRY[id].data_mode !== 'auto',
) as MarketplaceId[]

/** Labels map for UI */
export const MARKETPLACE_LABELS: Record<MarketplaceId, string> = Object.fromEntries(
  MARKETPLACE_IDS.map((id) => [id, MARKETPLACE_REGISTRY[id].display_name]),
) as Record<MarketplaceId, string>

/** Colors map for UI */
export const MARKETPLACE_COLORS: Record<MarketplaceId, { color: string; text_color: string; icon: string }> = Object.fromEntries(
  MARKETPLACE_IDS.map((id) => {
    const { color, text_color, icon } = MARKETPLACE_REGISTRY[id].ui
    return [id, { color, text_color, icon }]
  }),
) as Record<MarketplaceId, { color: string; text_color: string; icon: string }>
