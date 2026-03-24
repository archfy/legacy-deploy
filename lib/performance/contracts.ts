// ═══════════════════════════════════════════════════════════════════════
// lib/performance/contracts.ts
// Typed entities + enums for Block 3 — Performance Intelligence.
// Covers subdomains: Métricas and Performance.
// Domain boundary:
//   Métricas = aggregation, comparison, KPI consolidation, reports
//   Performance = executive dashboard, synthesis, health, trends
//   Influencers Ops = separate file (lib/influencers/contracts.ts)
// ═══════════════════════════════════════════════════════════════════════

// ── Subdomains ───────────────────────────────────────────────────────

export const PERFORMANCE_BLOCK_NAME = 'Performance Intelligence' as const
export const PERFORMANCE_BLOCK_ID = 'block_3' as const

export const SUBDOMAINS = ['metricas', 'performance', 'influencers_ops'] as const
export type Subdomain = (typeof SUBDOMAINS)[number]

// ── Capabilities — Métricas ──────────────────────────────────────────

export const METRICAS_CAPABILITIES = [
  'load_metrics_dashboard',
  'compare_periods',
  'aggregate_media_metrics',
  'aggregate_ecommerce_metrics',
  'export_metrics_snapshot',
  'generate_ai_report',
] as const
export type MetricasCapability = (typeof METRICAS_CAPABILITIES)[number]

// ── Capabilities — Performance ───────────────────────────────────────

export const PERFORMANCE_CAPABILITIES = [
  'load_performance_dashboard',
  'compute_performance_summary',
  'generate_report_insights',
  'surface_kpi_health',
  'surface_trends',
] as const
export type PerformanceCapability = (typeof PERFORMANCE_CAPABILITIES)[number]

// ── All Block 3 capabilities (Métricas + Performance only) ───────────

export const BLOCK3_MP_CAPABILITIES = [
  ...METRICAS_CAPABILITIES,
  ...PERFORMANCE_CAPABILITIES,
] as const

// ── Outputs ──────────────────────────────────────────────────────────

export const METRICAS_OUTPUTS = [
  'metrics_dashboard',
  'period_comparison',
  'ai_report',
  'metrics_snapshot',
] as const
export type MetricasOutput = (typeof METRICAS_OUTPUTS)[number]

export const PERFORMANCE_OUTPUTS = [
  'performance_dashboard',
  'performance_summary',
  'report_insights',
  'kpi_health',
  'trends',
] as const
export type PerformanceOutput = (typeof PERFORMANCE_OUTPUTS)[number]

// ── Lifecycle stages ─────────────────────────────────────────────────

export const LIFECYCLE_STAGES = [
  'ingest_upstream',
  'normalize',
  'aggregate',
  'analyze',
  'render',
  'compare_review',
] as const
export type LifecycleStage = (typeof LIFECYCLE_STAGES)[number]

// ── KPI Health ───────────────────────────────────────────────────────

export const KPI_HEALTH_TIERS = ['rising', 'stable', 'declining', 'unknown'] as const
export type KpiHealthTier = (typeof KPI_HEALTH_TIERS)[number]

// ── Period comparison ────────────────────────────────────────────────

export interface PeriodRange {
  start: string // ISO date
  end: string   // ISO date
}

export interface PeriodComparison {
  current: PeriodRange
  previous: PeriodRange
}

// ── Metrics aggregation ──────────────────────────────────────────────

export type MetricsProvider = 'meta_ads' | 'google_ads' | 'shopify' | 'yampi' | 'ga4'

export interface AggregatedMetric {
  provider: MetricsProvider
  metric_key: string
  current_value: number
  previous_value: number | null
  change_pct: number | null
  health: KpiHealthTier
}

export interface MetricsDashboardPayload {
  workspace_id: string
  period: PeriodComparison
  metrics: AggregatedMetric[]
  generated_at: string
}

// ── Performance summary ──────────────────────────────────────────────

export interface PerformanceSummary {
  workspace_id: string
  period: PeriodRange
  revenue: number
  orders: number
  sessions: number
  conversion_rate: number
  roas: number | null
  ad_spend: number | null
  health: KpiHealthTier
  computed_at: string
}

// ── Route registry ───────────────────────────────────────────────────

export const METRICAS_ROUTES = [
  'app/api/performance/metrics/route.ts',
  'app/api/metricas/relatorio/route.ts',
] as const

export const PERFORMANCE_ROUTES = [
  'app/api/performance/metrics/route.ts',
] as const

// ── Page registry ────────────────────────────────────────────────────

export const METRICAS_PAGES = [
  'app/(student)/metricas/page.tsx',
  'app/(student)/metricas/MetricsClient.tsx',
  'app/(student)/metricas/loading.tsx',
] as const

export const PERFORMANCE_PAGES = [
  'app/(student)/performance/page.tsx',
  'app/(student)/performance/PerformanceDashboardClient.tsx',
  'app/(student)/performance/PerformanceComponents.tsx',
  'app/(student)/performance/performance-utils.ts',
  'app/(student)/performance/loading.tsx',
] as const

// ── Boundary enforcement ─────────────────────────────────────────────

export const OUT_OF_SCOPE = [
  'social_listening',
  'ingestion_scan_capture',
  'creator_intelligence',
  'pipeline_kanban',
  'ads_monitorados',
  'integrations',
  'marketplaces',
  'observer',
  'companies_admin_auth',
] as const
export type OutOfScope = (typeof OUT_OF_SCOPE)[number]
