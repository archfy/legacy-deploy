// ═══════════════════════════════════════════════════════════════════════
// [L01] lib/integrations/types.ts
// ═══════════════════════════════════════════════════════════════════════
// ID:       L01
// ORIGEM:   Constituição Interna do Bloco de Integrações — Axiomas INT₁–INT₇
// DEPENDE:  —
// RECEBE:   —
// EXPÕE:    ProviderId, AuthMethod, RequiredCapability, OptionalCapability,
//           Capability, IntegrationStatus, LifecyclePhase, CleanupAction,
//           CleanupRule, CleanupPolicy, ProviderEntry, CapabilityMatrix
// ESTADO:   FINAL
// BINDINGS: catálogo_completo, capacidades_obrigatórias, capacidades_opcionais,
//           status_model_único, lifecycle_canônico, cleanup_policy, matriz_completa
// ═══════════════════════════════════════════════════════════════════════

// ────────────────────────────────────────────────────────
// §1  PROVIDER IDS — 6 provedores oficiais, zero inventados
// ────────────────────────────────────────────────────────

export const PROVIDER_IDS = [
  'meta_ads',
  'google_ads',
  'ga4',
  'shopify',
  'yampi',
  'mercadolivre',
  'tiktok_ads',
] as const

export type ProviderId = (typeof PROVIDER_IDS)[number]

// ────────────────────────────────────────────────────────
// §2  AUTH METHODS
// ────────────────────────────────────────────────────────

export const AUTH_METHODS = ['oauth', 'token', 'api_key'] as const
export type AuthMethod = (typeof AUTH_METHODS)[number]

// ────────────────────────────────────────────────────────
// §3  CAPABILITIES — 4 obrigatórias + 10 opcionais
// ────────────────────────────────────────────────────────

export const REQUIRED_CAPABILITIES = [
  'connect',
  'disconnect',
  'status_read',
  'sync',
] as const

export type RequiredCapability = (typeof REQUIRED_CAPABILITIES)[number]

export const OPTIONAL_CAPABILITIES = [
  'oauth_callback',
  'account_select',
  'property_select',
  'webhook_ingest',
  'aggregate',
  'diagnostics',
  'backfill',
  'inventory_sync',
  'finance_sync',
  'claims_sync',
] as const

export type OptionalCapability = (typeof OPTIONAL_CAPABILITIES)[number]

export const ALL_CAPABILITIES = [
  ...REQUIRED_CAPABILITIES,
  ...OPTIONAL_CAPABILITIES,
] as const

export type Capability = RequiredCapability | OptionalCapability

// ────────────────────────────────────────────────────────
// §4  STATUS / HEALTH MODEL — 10 estados, enum único
// ────────────────────────────────────────────────────────

export const INTEGRATION_STATUSES = [
  'not_connected',
  'connected_unconfigured',
  'connected_ready',
  'token_expired',
  'sync_in_progress',
  'sync_ok',
  'sync_error_transient',
  'sync_error_permanent',
  'webhook_only',
  'disabled',
] as const

export type IntegrationStatus = (typeof INTEGRATION_STATUSES)[number]

// ────────────────────────────────────────────────────────
// §5  LIFECYCLE PHASES — 9 fases canônicas
// ────────────────────────────────────────────────────────

export const LIFECYCLE_PHASES = [
  'connect',
  'callback_authorize',
  'configure',
  'ready',
  'sync',
  'diagnose',
  'backfill',
  'disconnect',
  'reconnect',
] as const

export type LifecyclePhase = (typeof LIFECYCLE_PHASES)[number]

// ────────────────────────────────────────────────────────
// §6  CLEANUP POLICY — ações e regras por categoria
// ────────────────────────────────────────────────────────

export const CLEANUP_ACTIONS = ['delete', 'preserve', 'invalidate', 'keep_as_history'] as const
export type CleanupAction = (typeof CLEANUP_ACTIONS)[number]

export type CleanupRule = {
  target: string
  action: CleanupAction
  description: string
}

export type CleanupPolicy = {
  on_disconnect: CleanupRule[]
  on_reconnect: {
    restored: string[]
    requires_new_auth: boolean
  }
}

// ────────────────────────────────────────────────────────
// §7  PROVIDER CATEGORY — classificação para UI/dispatch
// ────────────────────────────────────────────────────────

export const PROVIDER_CATEGORIES = ['ads', 'analytics', 'ecommerce', 'marketplace'] as const
export type ProviderCategory = (typeof PROVIDER_CATEGORIES)[number]

// ────────────────────────────────────────────────────────
// §8  PROVIDER UI CONFIG — metadata de apresentação
// ────────────────────────────────────────────────────────

export type ProviderUIConfig = {
  color: string
  text_color: string
  icon: string
  description: string
  connect_method: 'oauth' | 'one_click' | 'token_form' | 'shop_form'
  route_slug: string  // URL path segment: meta, google-ads, ga4, shopify, yampi, mercadolivre
}

// ────────────────────────────────────────────────────────
// §9  PROVIDER ENTRY — registro completo de um provedor
// ────────────────────────────────────────────────────────

export type ProviderEntry = {
  provider_id: ProviderId
  display_name: string
  auth_method: AuthMethod
  category: ProviderCategory
  capabilities: readonly Capability[]
  status_default: IntegrationStatus
  data_tables: readonly string[]
  cleanup_policy: CleanupPolicy
  routes: readonly string[]
  ui: ProviderUIConfig
  /** Whether this provider is dispatched by the central cron sync job. */
  cron_sync: boolean
  /** If set, this provider shares OAuth session with another provider (e.g. ga4 → google_ads). */
  shared_auth_with?: ProviderId
}

// ────────────────────────────────────────────────────────
// §10  COMING SOON — placeholder providers not yet in Ω
// ────────────────────────────────────────────────────────

export type ComingSoonProvider = {
  id: string
  display_name: string
  category: ProviderCategory
  ui: Pick<ProviderUIConfig, 'color' | 'text_color' | 'icon' | 'description'>
}

// ────────────────────────────────────────────────────────
// §8  CAPABILITY MATRIX — tipo da tabela cruzada
// ────────────────────────────────────────────────────────

export type CapabilityMatrix = Record<ProviderId, Record<Capability, boolean>>

// ────────────────────────────────────────────────────────
// §9  LIFECYCLE TRANSITION
// ────────────────────────────────────────────────────────

export type LifecycleTransition = {
  from: LifecyclePhase
  to: LifecyclePhase
  trigger: string
  status_after: IntegrationStatus
}
