import type { Database, Json } from '@/lib/types/database'

type JsonMap = { [key: string]: Json | undefined }

type LooseTable<Row> = {
  Row: Row
  Insert: Partial<Row>
  Update: Partial<Row>
  Relationships: []
}

type WorkspaceIntegrationRow = {
  id: string
  workspace_id: string
  provider: string
  access_token: string | null
  refresh_token: string | null
  token_expires_at: string | null
  account_id: string | null
  account_name: string | null
  status: string | null
  metadata: JsonMap | null
  created_at: string | null
  updated_at: string | null
}

type AdsMetricsRow = {
  id: string
  workspace_id: string
  provider: string
  date: string
  campaign_id: string | null
  campaign_name: string | null
  adset_id: string | null
  adset_name: string | null
  spend: number | null
  impressions: number | null
  clicks: number | null
  conversions: number | null
  revenue: number | null
  cpm: number | null
  cpc: number | null
  ctr: number | null
  roas: number | null
  page_views: number | null
  outbound_clicks: number | null
  add_to_cart: number | null
  initiate_checkout: number | null
  add_payment_info: number | null
  synced_at: string | null
}

type EcommerceMetricsRow = {
  id: string
  workspace_id: string
  provider: string
  date: string
  revenue: number | null
  orders: number | null
  items_sold: number | null
  avg_ticket: number | null
  sessions: number | null
  conversion_rate: number | null
  synced_at: string | null
}

type YampiOrderItem = {
  product_id: string
  name: string
  quantity: number
  price: number
}

type YampiOrdersRow = {
  id: string
  workspace_id: string
  order_id: string
  date: string
  status: string
  payment_method: string | null
  coupon_code: string | null
  state: string | null
  revenue: number | null
  items: YampiOrderItem[] | null
  free_shipping: boolean | null
  synced_at: string | null
}

type YampiMetricsRow = {
  id: string
  workspace_id: string
  date: string
  revenue: number | null
  orders: number | null
  avg_ticket: number | null
  checkout_conversion: number | null
  pix_approval_rate: number | null
  cancellation_rate: number | null
  synced_at: string | null
}

type InfluencerRow = {
  id: string
  workspace_id: string
  name: string
  instagram: string | null
  category: string | null
  coupon_code: string
  fee_type: string
  monthly_fee: number | null
  commission_pct: number | null
  start_date: string | null
  end_date: string | null
  notes: string | null
  is_active: boolean | null
  tier: string | null
  contract_status: string | null
  followers_count: number | null
  niche: string | null
  total_sequences: number | null
  utm_url: string | null
  utm_source: string | null
  utm_medium: string | null
  utm_campaign: string | null
  utm_full_url: string | null
  created_at: string | null
  updated_at: string | null
}

type InfluencerSequenceRow = {
  id: string
  influencer_id: string
  workspace_id: string
  sequence_number: number
  scheduled_date: string
  content_type: string | null
  description: string | null
  status: string | null
  published_at: string | null
  cost: number | null
  created_at: string | null
}

type InfluencerRenewalRow = {
  id: string
  influencer_id: string
  workspace_id: string
  renewal_number: number
  start_date: string
  end_date: string | null
  fee_type: string
  monthly_fee: number | null
  commission_pct: number | null
  notes: string | null
  is_current: boolean | null
  created_at: string | null
}

type MlOrderItem = {
  item_id: string
  title: string
  quantity: number
  unit_price: number
  sku: string | null
}

type MlOrdersRow = {
  id: string
  workspace_id: string
  order_id: string
  date: string
  status: string
  revenue: number | null
  shipping_cost: number | null
  marketplace_fee: number | null
  net_revenue: number | null
  ml_commission: number | null
  ml_fixed_fee: number | null
  ml_financing_fee: number | null
  frete_custo: number | null
  net_revenue_full: number | null
  payment_method: string | null
  payment_status: string | null
  buyer_id: string | null
  buyer_nickname: string | null
  items: MlOrderItem[] | null
  shipping_id: string | null
  currency: string | null
}

type MlInventoryRow = {
  id: string
  workspace_id: string
  item_id: string
  sku: string | null
  title: string
  available_qty: number | null
  total_qty: number | null
  sold_qty: number | null
  price: number | null
  inventory_id: string | null
  logistic_type: string | null
  health: number | null
  listing_type_id: string | null
  thumbnail: string | null
  updated_at: string | null
}

type MlClaimRow = {
  id: string
  workspace_id: string
  claim_id: string
  order_id: string | null
  type: string | null
  status: string | null
  reason: string | null
  amount: number | null
  resolution_type: string | null
  resolution_status: string | null
  created_at_ml: string | null
}

type MarketplaceManualCostsRow = {
  id: string
  workspace_id: string
  month: string
  ml_ads_cost: number | null
  ml_fulfillment_cost: number | null
  ml_return_fee: number | null
  ml_other_fees: number | null
  notes: string | null
  created_at: string | null
  updated_at: string | null
}

type MarketplaceManualMetricRow = {
  id: string
  workspace_id: string
  marketplace: string
  date: string
  revenue: number | null
  orders: number | null
  tax_rate_percent: number | null
  shipping_rate_percent: number | null
  ads_investment: number | null
  other_costs: number | null
  created_at: string | null
  updated_at: string | null
}

type MlFinanceOperationRow = {
  id: string
  workspace_id: string
  operation_id: string
  date: string
  type: string | null
  status: string | null
  amount: number | null
  net_amount: number | null
  fee_amount: number | null
  description: string | null
  reference_id: string | null
  currency: string | null
}

type Ga4MetricsRow = {
  id: string
  workspace_id: string
  date: string
  sessions: number | null
  organic_sessions: number | null
  paid_sessions: number | null
  direct_sessions: number | null
  social_sessions: number | null
}

type SocialMentionRow = {
  id: string
  workspace_id: string
  platform: string
  media_id: string
  media_type: string | null
  media_url: string | null
  thumbnail_url: string | null
  permalink: string | null
  caption: string | null
  username: string | null
  mention_type: string | null
  hashtag: string | null
  like_count: number | null
  comments_count: number | null
  timestamp: string | null
  status: string | null
  claude_analysis: JsonMap | null
  created_at: string | null
  updated_at: string | null
}

type SocialListeningConfigRow = {
  id: string
  workspace_id: string
  ig_hashtags: string[] | null
  tiktok_hashtags: string[] | null
  last_sync_mentions: string | null
  last_sync_hashtags: string | null
  created_at: string | null
  updated_at: string | null
}

type ObserverSessionRow = {
  id: string
  root_owner_user_id: string
  target_workspace_id: string
  view_profile: string
  mode: string
  reason: string | null
  ip: string | null
  user_agent: string | null
  created_at: string
  expires_at: string
  revoked_at: string | null
}

type ObserverAuditLogRow = {
  id: string
  session_id: string
  actor_user_id: string
  target_workspace_id: string
  view_profile: string
  route_accessed: string
  http_method: string
  resource_type: string | null
  resource_id: string | null
  mutation_blocked: boolean
  reason: string | null
  duration_ms: number | null
  timestamp: string
}

type PerformanceGoalsRow = {
  id: string
  workspace_id: string
  year: number
  month: number
  meta_receita: number
  meta_investimento: number
  meta_cps: number
  meta_conversao: number
  meta_ticket: number
  meta_roas: number
  days_in_month: number
  current_day: number
  created_at: string
  updated_at: string
}

export type MutationReceiptRow = {
  id: string
  workspace_id: string
  domain: string
  action: string
  operation_id: string
  content_hash: string
  status: string
  response_data: unknown
  created_at: string
  expires_at: string
}

export type SalesForecastRow = {
  id?: string
  workspace_id: string
  year: number
  month: number
  channel: string
  is_realizado: boolean
  faturamento_bruto?: number | null
  pedidos?: number | null
  investimento_midia?: number | null
  imposto_pct?: number | null
  cmv_pct?: number | null
  taxas_pct?: number | null
  comissao_marketplace_pct?: number | null
  cancelamento_pct?: number | null
  logistica_rs?: number | null
  imported_from_midia_plan?: boolean | null
  created_at?: string
  updated_at?: string
}
export type MediaPlanRow = Record<string, unknown>
export type MediaPlanMetricRow = Record<string, unknown>

export type AppDatabase = Database & {
  public: Database['public'] & {
    Tables: Database['public']['Tables'] & {
      workspace_integrations: LooseTable<WorkspaceIntegrationRow>
      ads_metrics: LooseTable<AdsMetricsRow>
      ecommerce_metrics: LooseTable<EcommerceMetricsRow>
      yampi_orders: LooseTable<YampiOrdersRow>
      yampi_metrics: LooseTable<YampiMetricsRow>
      influencers: LooseTable<InfluencerRow>
      influencer_sequences: LooseTable<InfluencerSequenceRow>
      influencer_renewals: LooseTable<InfluencerRenewalRow>
      ml_orders: LooseTable<MlOrdersRow>
      ml_inventory: LooseTable<MlInventoryRow>
      ml_claims: LooseTable<MlClaimRow>
      marketplace_manual_costs: LooseTable<MarketplaceManualCostsRow>
      ml_manual_costs: LooseTable<MarketplaceManualCostsRow>
      marketplace_manual_metrics: LooseTable<MarketplaceManualMetricRow>
      ml_finance_operations: LooseTable<MlFinanceOperationRow>
      ga4_metrics: LooseTable<Ga4MetricsRow>
      social_mentions: LooseTable<SocialMentionRow>
      social_listening_config: LooseTable<SocialListeningConfigRow>
      observer_sessions: LooseTable<ObserverSessionRow>
      observer_audit_log: LooseTable<ObserverAuditLogRow>
      workspace_performance_goals: LooseTable<PerformanceGoalsRow>
      mutation_receipts: LooseTable<MutationReceiptRow>
      sales_forecast: LooseTable<SalesForecastRow>
      media_plans: LooseTable<MediaPlanRow>
      media_plan_metrics: LooseTable<MediaPlanMetricRow>
    }
  }
}

export type WorkspaceIntegration = WorkspaceIntegrationRow
export type AdsMetrics = AdsMetricsRow
export type EcommerceMetrics = EcommerceMetricsRow
export type YampiOrders = YampiOrdersRow
export type YampiMetrics = YampiMetricsRow
export type Influencer = InfluencerRow
export type InfluencerSequence = InfluencerSequenceRow
export type InfluencerRenewal = InfluencerRenewalRow
export type MlOrder = MlOrdersRow
export type MlInventory = MlInventoryRow
export type MlClaim = MlClaimRow
export type MarketplaceManualCosts = MarketplaceManualCostsRow
export type MarketplaceManualMetric = MarketplaceManualMetricRow
export type MlFinanceOperation = MlFinanceOperationRow
export type SocialMention = SocialMentionRow
export type SocialListeningConfig = SocialListeningConfigRow
export type PerformanceGoals = PerformanceGoalsRow
