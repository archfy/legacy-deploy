// ═══════════════════════════════════════════════════════════════════════
// lib/marketplaces/types.ts
// ═══════════════════════════════════════════════════════════════════════
// Axiomas do Bloco 2: Marketplaces / Consolidação Operacional
//
// MK₁  Catálogo oficial: 5 marketplaces, zero inventados
// MK₂  Cada marketplace tem um DataMode: auto | manual | coming_soon
// MK₃  6 subdomínios de dados: orders, inventory, costs, tax, claims, consolidated
// MK₄  Cada marketplace declara capacidades por subdomínio
// MK₅  Health model: freshness + completeness
// MK₆  Relação formal com Block 1 (integrations) e coming-soon
// ═══════════════════════════════════════════════════════════════════════

// ────────────────────────────────────────────────────────
// §1  MARKETPLACE IDS — 5 marketplaces oficiais
// ────────────────────────────────────────────────────────

export const MARKETPLACE_IDS = [
  'mercadolivre',
  'shopee',
  'magalu',
  'netshoes',
  'tiktok_shop',
] as const

export type MarketplaceId = (typeof MARKETPLACE_IDS)[number]

// ────────────────────────────────────────────────────────
// §2  DATA MODE — how data enters the system
// ────────────────────────────────────────────────────────

/**
 * auto         → data synced automatically via Block 1 integration
 * manual       → user enters data via manual-entry UI
 * coming_soon  → integration planned but not yet available (manual fallback)
 */
export const DATA_MODES = ['auto', 'manual', 'coming_soon'] as const
export type DataMode = (typeof DATA_MODES)[number]

// ────────────────────────────────────────────────────────
// §3  DATA SUBDOMAINS — what data the block operates on
// ────────────────────────────────────────────────────────

export const SUBDOMAINS = [
  'orders',         // pedidos, receita, ticket médio
  'inventory',      // estoque, SKUs, saúde de anúncios
  'costs',          // comissões, frete, custos manuais (ads, fulfillment, etc)
  'tax_config',     // configuração fiscal por marketplace (% imposto, % frete)
  'claims',         // reclamações, disputas, devoluções
  'consolidated',   // visão agregada multi-marketplace
] as const

export type Subdomain = (typeof SUBDOMAINS)[number]

// ────────────────────────────────────────────────────────
// §4  CAPABILITY per subdomain
// ────────────────────────────────────────────────────────

/**
 * auto       → data comes from integration sync (Block 1)
 * manual     → user enters via UI (manual-entry / manual-costs)
 * computed   → derived from other data (e.g. consolidated = sum of all)
 * none       → not available for this marketplace
 */
export const CAPABILITY_MODES = ['auto', 'manual', 'computed', 'none'] as const
export type CapabilityMode = (typeof CAPABILITY_MODES)[number]

export type MarketplaceCapabilities = Record<Subdomain, CapabilityMode>

// ────────────────────────────────────────────────────────
// §5  DATA HEALTH — freshness + completeness
// ────────────────────────────────────────────────────────

export type DataHealth = 'fresh' | 'stale' | 'empty' | 'error'

export type MarketplaceHealth = {
  marketplace: MarketplaceId
  status: DataHealth
  severity: 'ok' | 'warn' | 'critical'
  lastSync: string | null
  staleDays: number
  completeness: number
  subdomains: Partial<Record<Subdomain, DataHealth>>
}

// ────────────────────────────────────────────────────────
// §6  MARKETPLACE ENTRY — registry row
// ────────────────────────────────────────────────────────

export type MarketplaceEntry = {
  id: MarketplaceId
  display_name: string
  data_mode: DataMode
  /** Block 1 provider ID that feeds auto data (null if manual-only) */
  integration_provider: string | null
  /** Capabilities per subdomain */
  capabilities: MarketplaceCapabilities
  /** UI configuration */
  ui: {
    color: string
    text_color: string
    icon: string      // 2-char badge (ML, SP, MG, NS, TK)
    description: string
  }
  /** DB tables this marketplace reads from / writes to */
  tables: {
    auto_orders?: string    // e.g. 'ml_orders' for mercadolivre
    auto_inventory?: string // e.g. 'ml_inventory'
    auto_claims?: string    // e.g. 'ml_claims'
    manual_metrics: string  // 'marketplace_manual_metrics'
    manual_costs?: string   // 'ml_manual_costs' (ML only)
  }
  /** RPC functions used for auto aggregation */
  rpcs: string[]
}
