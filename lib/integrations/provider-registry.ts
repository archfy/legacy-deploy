// ═══════════════════════════════════════════════════════════════════════
// [L02] lib/integrations/provider-registry.ts
// ═══════════════════════════════════════════════════════════════════════
// ID:       L02
// ORIGEM:   Constituição Interna do Bloco de Integrações — Axiomas INT₁, INT₄
// DEPENDE:  L01 (types.ts)
// RECEBE:   —
// EXPÕE:    PROVIDER_REGISTRY, getProvider, getAllProviders, getProviderIds,
//           getProvidersByAuthMethod, getProviderDataTables, getProviderRoutes
// ESTADO:   FINAL
// BINDINGS: catálogo_completo ✅
// ═══════════════════════════════════════════════════════════════════════

import type {
  ProviderId,
  ProviderEntry,
  AuthMethod,
  Capability,
  CleanupPolicy,
  ProviderCategory,
} from './types'
import { PROVIDER_IDS } from './types'

// ────────────────────────────────────────────────────────
// §1  CLEANUP POLICIES — por provedor
// ────────────────────────────────────────────────────────

const META_ADS_CLEANUP: CleanupPolicy = {
  on_disconnect: [
    { target: 'workspace_integrations row', action: 'delete', description: 'Remove registro de conexão' },
    { target: 'ads_metrics (provider=meta_ads)', action: 'delete', description: 'Remove métricas de campanhas' },
    { target: 'access_token', action: 'invalidate', description: 'Token OAuth invalidado' },
    { target: 'refresh_token', action: 'invalidate', description: 'Refresh token invalidado' },
  ],
  on_reconnect: {
    restored: ['ads_metrics will be re-synced from API'],
    requires_new_auth: true,
  },
}

const GOOGLE_ADS_CLEANUP: CleanupPolicy = {
  on_disconnect: [
    { target: 'workspace_integrations row', action: 'delete', description: 'Remove registro de conexão' },
    { target: 'ads_metrics (provider=google_ads)', action: 'delete', description: 'Remove métricas de campanhas' },
    { target: 'access_token', action: 'invalidate', description: 'Token OAuth invalidado' },
    { target: 'refresh_token', action: 'invalidate', description: 'Refresh token invalidado' },
  ],
  on_reconnect: {
    restored: ['ads_metrics will be re-synced from API'],
    requires_new_auth: true,
  },
}

const GA4_CLEANUP: CleanupPolicy = {
  on_disconnect: [
    { target: 'workspace_integrations row', action: 'delete', description: 'Remove registro de conexão' },
    { target: 'ga4_metrics', action: 'delete', description: 'Remove métricas GA4' },
    { target: 'access_token (service account)', action: 'invalidate', description: 'Credencial invalidada' },
  ],
  on_reconnect: {
    restored: ['ga4_metrics will be re-synced from GA4 API'],
    requires_new_auth: true,
  },
}

const SHOPIFY_CLEANUP: CleanupPolicy = {
  on_disconnect: [
    { target: 'workspace_integrations row', action: 'delete', description: 'Remove registro de conexão' },
    { target: 'ecommerce_metrics (provider=shopify)', action: 'delete', description: 'Remove métricas de e-commerce' },
    { target: 'access_token', action: 'invalidate', description: 'Token Admin API invalidado' },
  ],
  on_reconnect: {
    restored: ['ecommerce_metrics will be re-synced from Shopify API'],
    requires_new_auth: true,
  },
}

const YAMPI_CLEANUP: CleanupPolicy = {
  on_disconnect: [
    { target: 'workspace_integrations row', action: 'delete', description: 'Remove registro de conexão' },
    { target: 'yampi_orders', action: 'keep_as_history', description: 'Pedidos preservados como histórico' },
    { target: 'yampi_metrics', action: 'delete', description: 'Remove métricas agregadas' },
    { target: 'api credentials (env-based)', action: 'preserve', description: 'Credenciais são env vars, não por-workspace' },
  ],
  on_reconnect: {
    restored: ['yampi_orders (historical)', 'yampi_metrics will be re-aggregated'],
    requires_new_auth: false,
  },
}

const MERCADOLIVRE_CLEANUP: CleanupPolicy = {
  on_disconnect: [
    { target: 'workspace_integrations row', action: 'delete', description: 'Remove registro de conexão' },
    { target: 'ml_orders', action: 'keep_as_history', description: 'Pedidos preservados como histórico' },
    { target: 'ml_items', action: 'keep_as_history', description: 'Anúncios preservados como histórico' },
    { target: 'ml_inventory', action: 'delete', description: 'Remove snapshot de inventário' },
    { target: 'ml_claims', action: 'keep_as_history', description: 'Reclamações preservadas como histórico' },
    { target: 'ml_finance_operations', action: 'keep_as_history', description: 'Operações financeiras preservadas' },
    { target: 'ml_finances', action: 'keep_as_history', description: 'Resumo financeiro preservado' },
    { target: 'access_token', action: 'invalidate', description: 'Token OAuth invalidado' },
    { target: 'refresh_token', action: 'invalidate', description: 'Refresh token invalidado' },
  ],
  on_reconnect: {
    restored: ['ml_orders (historical)', 'ml_items (historical)', 'ml_claims (historical)', 'ml_finance_operations (historical)', 'ml_finances (historical)'],
    requires_new_auth: true,
  },
}

// ────────────────────────────────────────────────────────
// §2  PROVIDER REGISTRY — verdade central, 6 provedores
// ────────────────────────────────────────────────────────

export const PROVIDER_REGISTRY: Record<ProviderId, ProviderEntry> = {
  meta_ads: {
    provider_id: 'meta_ads',
    display_name: 'Meta Ads',
    auth_method: 'oauth',
    category: 'ads',
    capabilities: [
      'connect', 'disconnect', 'status_read', 'sync',
      'oauth_callback', 'account_select',
    ] as const satisfies readonly Capability[],
    status_default: 'not_connected',
    data_tables: ['ads_metrics'],
    cleanup_policy: META_ADS_CLEANUP,
    routes: [
      'app/api/integrations/meta/connect/route.ts',
      'app/api/integrations/meta/callback/route.ts',
      'app/api/integrations/meta/accounts/route.ts',
      'app/api/integrations/meta/sync/route.ts',
      'app/api/integrations/disconnect/route.ts',
    ],
    ui: {
      color: '#1877F2',
      text_color: '#ffffff',
      icon: 'META',
      description: 'Facebook & Instagram Ads — métricas de campanhas, ROAS, CPA.',
      connect_method: 'oauth',
      route_slug: 'meta',
    },
    cron_sync: true,
  },

  google_ads: {
    provider_id: 'google_ads',
    display_name: 'Google Ads',
    auth_method: 'oauth',
    category: 'ads',
    capabilities: [
      'connect', 'disconnect', 'status_read', 'sync',
      'oauth_callback', 'account_select',
    ] as const satisfies readonly Capability[],
    status_default: 'not_connected',
    data_tables: ['ads_metrics'],
    cleanup_policy: GOOGLE_ADS_CLEANUP,
    routes: [
      'app/api/integrations/google-ads/connect/route.ts',
      'app/api/integrations/google-ads/callback/route.ts',
      'app/api/integrations/google-ads/accounts/route.ts',
      'app/api/integrations/google-ads/sync/route.ts',
      'app/api/integrations/disconnect/route.ts',
    ],
    ui: {
      color: '#4285F4',
      text_color: '#ffffff',
      icon: 'GADS',
      description: 'Campanhas de Google Search, Display e YouTube.',
      connect_method: 'oauth',
      route_slug: 'google-ads',
    },
    cron_sync: true,
  },

  ga4: {
    provider_id: 'ga4',
    display_name: 'Google Analytics 4',
    auth_method: 'oauth',
    category: 'analytics',
    capabilities: [
      'connect', 'disconnect', 'status_read', 'sync',
      'oauth_callback', 'property_select',
    ] as const satisfies readonly Capability[],
    status_default: 'not_connected',
    data_tables: ['ga4_metrics'],
    cleanup_policy: GA4_CLEANUP,
    routes: [
      'app/api/integrations/ga4/properties/route.ts',
      'app/api/integrations/ga4/select-property/route.ts',
      'app/api/integrations/ga4/sync/route.ts',
      'app/api/integrations/disconnect/route.ts',
    ],
    ui: {
      color: '#E37400',
      text_color: '#ffffff',
      icon: 'GA4',
      description: 'Sessões orgânicas e pagas para taxa de conversão real.',
      connect_method: 'oauth',
      route_slug: 'ga4',
    },
    cron_sync: false,
    shared_auth_with: 'google_ads',
  },

  shopify: {
    provider_id: 'shopify',
    display_name: 'Shopify',
    auth_method: 'token',
    category: 'ecommerce',
    capabilities: [
      'connect', 'disconnect', 'status_read', 'sync',
    ] as const satisfies readonly Capability[],
    status_default: 'not_connected',
    data_tables: ['ecommerce_metrics'],
    cleanup_policy: SHOPIFY_CLEANUP,
    routes: [
      'app/api/integrations/shopify/connect/route.ts',
      'app/api/integrations/shopify/sync/route.ts',
      'app/api/integrations/disconnect/route.ts',
    ],
    ui: {
      color: '#96BF48',
      text_color: '#ffffff',
      icon: 'SHOP',
      description: 'Pedidos, receita, ticket médio e métricas de e-commerce.',
      connect_method: 'shop_form',
      route_slug: 'shopify',
    },
    cron_sync: true,
  },

  yampi: {
    provider_id: 'yampi',
    display_name: 'Yampi',
    auth_method: 'api_key',
    category: 'ecommerce',
    capabilities: [
      'connect', 'disconnect', 'status_read', 'sync',
      'webhook_ingest', 'aggregate', 'diagnostics',
    ] as const satisfies readonly Capability[],
    status_default: 'not_connected',
    data_tables: ['yampi_orders', 'yampi_metrics'],
    cleanup_policy: YAMPI_CLEANUP,
    routes: [
      'app/api/integrations/yampi/connect/route.ts',
      'app/api/integrations/yampi/sync/route.ts',
      'app/api/integrations/yampi/aggregate/route.ts',
      'app/api/integrations/yampi/diagnose/route.ts',
      'app/api/integrations/yampi/webhook/route.ts',
      'app/api/integrations/disconnect/route.ts',
    ],
    ui: {
      color: '#6C2BD9',
      text_color: '#ffffff',
      icon: 'YMP',
      description: 'Checkout, pedidos, aprovação PIX e métricas de conversão.',
      connect_method: 'one_click',
      route_slug: 'yampi',
    },
    cron_sync: true,
  },

  mercadolivre: {
    provider_id: 'mercadolivre',
    display_name: 'Mercado Livre',
    auth_method: 'oauth',
    category: 'marketplace',
    capabilities: [
      'connect', 'disconnect', 'status_read', 'sync',
      'oauth_callback', 'webhook_ingest', 'backfill',
      'inventory_sync', 'finance_sync', 'claims_sync',
    ] as const satisfies readonly Capability[],
    status_default: 'not_connected',
    data_tables: ['ml_orders', 'ml_items', 'ml_inventory', 'ml_claims', 'ml_finance_operations', 'ml_finances'],
    cleanup_policy: MERCADOLIVRE_CLEANUP,
    routes: [
      'app/api/integrations/mercadolivre/auth/route.ts',
      'app/api/integrations/mercadolivre/callback/route.ts',
      'app/api/integrations/mercadolivre/sync/route.ts',
      'app/api/integrations/mercadolivre/items-sync/route.ts',
      'app/api/integrations/mercadolivre/inventory-sync/route.ts',
      'app/api/integrations/mercadolivre/finance-sync/route.ts',
      'app/api/integrations/mercadolivre/claims-sync/route.ts',
      'app/api/integrations/mercadolivre/backfill-fees/route.ts',
      'app/api/integrations/mercadolivre/backfill-status/route.ts',
      'app/api/integrations/mercadolivre/webhook/route.ts',
      'app/api/integrations/disconnect/route.ts',
    ],
    ui: {
      color: '#FFE600',
      text_color: '#2D3277',
      icon: 'ML',
      description: 'Pedidos, receita líquida, taxas marketplace, reclamações e reputação.',
      connect_method: 'oauth',
      route_slug: 'mercadolivre',
    },
    cron_sync: false,
  },

  tiktok_ads: {
    provider_id: 'tiktok_ads',
    display_name: 'TikTok Ads',
    auth_method: 'oauth',
    category: 'ads',
    capabilities: [
      'connect', 'disconnect', 'status_read', 'sync',
      'oauth_callback', 'account_select',
    ] as const satisfies readonly Capability[],
    status_default: 'not_connected',
    data_tables: ['social_mentions', 'social_comments'],
    cleanup_policy: {
      on_disconnect: [
        { target: 'workspace_integrations row', action: 'delete', description: 'Remove registro de conexão' },
        { target: 'access_token', action: 'invalidate', description: 'Token OAuth invalidado' },
      ],
      on_reconnect: {
        restored: ['social mentions will be re-scanned from API'],
        requires_new_auth: true,
      },
    },
    routes: [
      'app/api/integrations/tiktok/connect/route.ts',
      'app/api/integrations/tiktok/callback/route.ts',
      'app/api/integrations/disconnect/route.ts',
    ],
    ui: {
      color: '#000000',
      text_color: '#ffffff',
      icon: 'TIKTOK',
      description: 'TikTok — monitoramento social, menções, creators e vídeos.',
      connect_method: 'oauth',
      route_slug: 'tiktok',
    },
    cron_sync: false, // social listening cron handles TikTok, not Block 1 sync-metrics
  },
}

// ────────────────────────────────────────────────────────
// §3  QUERY FUNCTIONS — consultas tipadas ao catálogo
// ────────────────────────────────────────────────────────

export function getProvider(id: ProviderId): ProviderEntry {
  return PROVIDER_REGISTRY[id]
}

export function getAllProviders(): ProviderEntry[] {
  return PROVIDER_IDS.map((id) => PROVIDER_REGISTRY[id])
}

export function getProviderIds(): readonly ProviderId[] {
  return PROVIDER_IDS
}

export function getProvidersByAuthMethod(method: AuthMethod): ProviderEntry[] {
  return getAllProviders().filter((p) => p.auth_method === method)
}

export function getProviderDataTables(id: ProviderId): readonly string[] {
  return PROVIDER_REGISTRY[id].data_tables
}

export function getProviderRoutes(id: ProviderId): readonly string[] {
  return PROVIDER_REGISTRY[id].routes
}

export function isValidProviderId(value: string): value is ProviderId {
  return (PROVIDER_IDS as readonly string[]).includes(value)
}

export function getProvidersByCategory(category: ProviderCategory): ProviderEntry[] {
  return getAllProviders().filter((p) => p.category === category)
}

export function getProviderColor(id: ProviderId): string {
  return PROVIDER_REGISTRY[id].ui.color
}

export function getProviderLabel(id: ProviderId): string {
  return PROVIDER_REGISTRY[id].display_name
}

/** Mapa id → display_name para todos os provedores. Substitui PLATFORM_LABELS hardcoded. */
export const PROVIDER_LABELS: Record<ProviderId, string> = Object.fromEntries(
  PROVIDER_IDS.map((id) => [id, PROVIDER_REGISTRY[id].display_name]),
) as Record<ProviderId, string>

/** Mapa id → cor para todos os provedores. Substitui PLATFORM_COLORS hardcoded. */
export const PROVIDER_COLORS: Record<ProviderId, string> = Object.fromEntries(
  PROVIDER_IDS.map((id) => [id, PROVIDER_REGISTRY[id].ui.color]),
) as Record<ProviderId, string>

/** Retorna o slug da URL de rotas do provedor (ex: 'meta', 'google-ads'). */
export function getRouteSlug(id: ProviderId): string {
  return PROVIDER_REGISTRY[id].ui.route_slug
}

/** Mapa id → route_slug para todos os provedores. */
export const PROVIDER_ROUTE_SLUGS: Record<ProviderId, string> = Object.fromEntries(
  PROVIDER_IDS.map((id) => [id, PROVIDER_REGISTRY[id].ui.route_slug]),
) as Record<ProviderId, string>

/**
 * If this provider shares OAuth with another, returns the parent provider ID.
 * e.g. ga4 → 'google_ads'. Returns null if no sharing.
 */
export function getSharedAuthProvider(id: ProviderId): ProviderId | null {
  return PROVIDER_REGISTRY[id].shared_auth_with ?? null
}

/**
 * Returns true if this provider uses another provider's OAuth session.
 */
export function hasSharedAuth(id: ProviderId): boolean {
  return !!PROVIDER_REGISTRY[id].shared_auth_with
}
