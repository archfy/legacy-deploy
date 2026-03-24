// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/contracts.ts
// Typed entities + enums for Block 3 — Performance Intelligence.
// Covers subdomain: Influencers Ops.
// Domain boundary:
//   Influencers Ops = operational/commercial management of influencers
//   NOT Creator Intelligence (strategic/health/matching — lib/creators/)
//   Influencers Ops tracks: orders, coupons, attribution, renewals, sequences
//   Creator Intelligence tracks: health score, media kit, campaign brief, matching
// ═══════════════════════════════════════════════════════════════════════

// ── Capabilities ─────────────────────────────────────────────────────

export const INFLUENCERS_CAPABILITIES = [
  'list_influencers',
  'create_influencer',
  'update_influencer',
  'track_orders',
  'track_coupons',
  'create_coupon',
  'track_attribution',
  'manage_sequences',
  'manage_renewals',
  'preview_influencer',
  'compute_influencer_performance',
] as const
export type InfluencersCapability = (typeof INFLUENCERS_CAPABILITIES)[number]

// ── Outputs ──────────────────────────────────────────────────────────

export const INFLUENCERS_OUTPUTS = [
  'influencer_list',
  'influencer_performance',
  'attribution_summary',
  'orders_summary',
  'coupons_summary',
  'renewals_status',
  'sequences_status',
] as const
export type InfluencersOutput = (typeof INFLUENCERS_OUTPUTS)[number]

// ── Lifecycle stages ─────────────────────────────────────────────────

export const INFLUENCERS_LIFECYCLE = [
  'register',
  'tracking',
  'attribution',
  'renewal_sequence',
  'performance_analysis',
] as const
export type InfluencersLifecycleStage = (typeof INFLUENCERS_LIFECYCLE)[number]

// ── Status enums ─────────────────────────────────────────────────────

export const INFLUENCER_STATUSES = ['active', 'inactive', 'paused'] as const
export type InfluencerStatus = (typeof INFLUENCER_STATUSES)[number]

export const RENEWAL_STATUSES = ['pending', 'active', 'expired', 'cancelled'] as const
export type RenewalStatus = (typeof RENEWAL_STATUSES)[number]

export const SEQUENCE_STATUSES = ['draft', 'active', 'completed', 'cancelled'] as const
export type SequenceStatus = (typeof SEQUENCE_STATUSES)[number]

export const COUPON_STATUSES = ['active', 'expired', 'disabled'] as const
export type CouponStatus = (typeof COUPON_STATUSES)[number]

// ── Entities ─────────────────────────────────────────────────────────

export interface InfluencerRecord {
  id: string
  workspace_id: string
  name: string
  email: string | null
  instagram_handle: string | null
  tiktok_handle: string | null
  coupon_code: string | null
  status: InfluencerStatus
  notes: string | null
  created_at: string
  updated_at: string
}

export interface InfluencerOrderSummary {
  influencer_id: string
  total_orders: number
  total_revenue: number
  period_start: string
  period_end: string
}

export interface InfluencerAttributionSummary {
  influencer_id: string
  sessions: number
  conversions: number
  revenue: number
  source: 'ga4'
  period_start: string
  period_end: string
}

export interface InfluencerRenewalRecord {
  id: string
  influencer_id: string
  workspace_id: string
  status: RenewalStatus
  start_date: string
  end_date: string
  notes: string | null
  created_at: string
}

export interface InfluencerSequenceRecord {
  id: string
  influencer_id: string
  workspace_id: string
  status: SequenceStatus
  sequence_type: string
  scheduled_at: string | null
  completed_at: string | null
  notes: string | null
  created_at: string
}

export interface InfluencerPerformancePayload {
  influencer: InfluencerRecord
  orders: InfluencerOrderSummary | null
  attribution: InfluencerAttributionSummary | null
  renewals: InfluencerRenewalRecord[]
  sequences: InfluencerSequenceRecord[]
}

// ── Route registry ───────────────────────────────────────────────────

export const INFLUENCERS_ROUTES = [
  'app/api/influencers/route.ts',
  'app/api/influencers/orders/route.ts',
  'app/api/influencers/performance/route.ts',
  'app/api/influencers/preview/route.ts',
  'app/api/influencers/renewals/route.ts',
  'app/api/influencers/sequences/route.ts',
  'app/api/influencers/create-coupon/route.ts',
  'app/api/influencers/ga4-attribution/route.ts',
] as const

// ── Page registry ────────────────────────────────────────────────────

export const INFLUENCERS_PAGES = [
  'app/(student)/metricas/InfluencersTab.tsx',
  'components/influencers/forms/InfluencerFormModal.tsx',
  'components/influencers/InfluencerRenewalModal.tsx',
  'app/(student)/metricas/InfluencerComponents.tsx',
  'app/(student)/metricas/influencers-utils.ts',
] as const
