import { z, type ZodSchema } from 'zod'
import { NextResponse } from 'next/server'

// ============================================================
// API Input Validation — Zod schemas + parse helper
//
// Usage in API routes:
//   import { parseBody, schemas } from '@/lib/api-schemas'
//
//   export async function POST(req: NextRequest) {
//     const parsed = await parseBody(req, schemas.syncRequest)
//     if (parsed.error) return parsed.error
//     const { workspace_id, date_from, date_to } = parsed.data
//   }
// ============================================================

// ── Parse helper ──

type ParseSuccess<T> = { data: T; error: null }
type ParseFailure = { data: null; error: NextResponse }
type ParseResult<T> = ParseSuccess<T> | ParseFailure

export async function parseBody<T>(
  req: Request,
  schema: ZodSchema<T>,
): Promise<ParseResult<T>> {
  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    return {
      data: null,
      error: NextResponse.json(
        { error: 'Invalid JSON body' },
        { status: 400 },
      ),
    }
  }

  const result = schema.safeParse(raw)

  if (!result.success) {
    const issues = result.error.issues.map((i) => ({
      path: i.path.join('.'),
      message: i.message,
    }))

    return {
      data: null,
      error: NextResponse.json(
        { error: 'Validation failed', issues },
        { status: 422 },
      ),
    }
  }

  return { data: result.data, error: null }
}

// ── Reusable field schemas ──

const workspaceId = z.string().uuid('workspace_id must be a valid UUID')
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
const optionalIsoDate = isoDate.optional()

// ── Common request schemas ──

export const schemas = {
  /** workspace_id only (most common pattern) */
  workspaceOnly: z.object({
    workspace_id: workspaceId,
  }),

  /** workspace_id + optional date range (sync routes) */
  syncRequest: z.object({
    workspace_id: workspaceId,
    date_from: optionalIsoDate,
    date_to: optionalIsoDate,
    force: z.boolean().optional(),
  }),

  /** Shopify connect */
  shopifyConnect: z.object({
    workspace_id: workspaceId,
    domain: z.string().min(1, 'domain is required').max(253),
    access_token: z.string().min(1, 'access_token is required'),
  }),

  /** Yampi connect */
  yampiConnect: z.object({
    workspace_id: workspaceId,
    alias: z.string().max(200).optional(),
  }),

  /** Integration disconnect */
  disconnectIntegration: z.object({
    workspace_id: workspaceId,
    provider: z.string().min(1, 'provider is required'),
  }),

  /** Meta / Google account selection */
  accountSelect: z.object({
    workspace_id: workspaceId,
    account_id: z.string().min(1, 'account_id is required'),
    account_name: z.string().optional(),
  }),

  /** Influencer create/update */
  influencerMutation: z.object({
    workspace_id: workspaceId,
    id: z.string().uuid().optional(),
    name: z.string().min(1).max(200).optional(),
    instagram: z.string().max(100).optional().nullable(),
    category: z.string().max(100).optional().nullable(),
    coupon_code: z.string().max(100).optional(),
    fee_type: z.enum(['monthly', 'commission', 'hybrid', 'barter']).optional(),
    monthly_fee: z.number().min(0).optional().nullable(),
    commission_pct: z.number().min(0).max(100).optional().nullable(),
    start_date: optionalIsoDate.nullable(),
    end_date: optionalIsoDate.nullable(),
    notes: z.string().max(2000).optional().nullable(),
    is_active: z.boolean().optional().nullable(),
    tier: z.string().max(50).optional().nullable(),
    contract_status: z.string().max(50).optional().nullable(),
    followers_count: z.number().int().min(0).optional().nullable(),
    niche: z.string().max(100).optional().nullable(),
    total_sequences: z.number().int().min(0).optional().nullable(),
    utm_source: z.string().max(200).optional().nullable(),
    utm_medium: z.string().max(200).optional().nullable(),
    utm_campaign: z.string().max(200).optional().nullable(),
  }),

  /** Influencer delete */
  influencerDelete: z.object({
    id: z.string().uuid('id must be a valid UUID'),
    workspace_id: workspaceId,
  }),

  /** Sales forecast upsert */
  salesForecastUpsert: z.object({
    workspace_id: workspaceId,
    year: z.number().int().min(2020).max(2100),
    month: z.number().int().min(1).max(12),
    channel: z.string().min(1).max(100),
    projected_revenue: z.number().min(0).optional(),
    projected_orders: z.number().int().min(0).optional(),
    projected_ticket: z.number().min(0).optional(),
    is_realizado: z.boolean().optional(),
  }),

  /** Marketplace manual entry */
  marketplaceManualEntry: z.object({
    workspace_id: workspaceId,
    marketplace: z.string().min(1).max(100),
    date: isoDate,
    revenue: z.number().min(0).optional().nullable(),
    orders: z.number().int().min(0).optional().nullable(),
    tax_rate_percent: z.number().min(0).max(100).optional().nullable(),
    shipping_rate_percent: z.number().min(0).max(100).optional().nullable(),
    ads_investment: z.number().min(0).optional().nullable(),
    other_costs: z.number().min(0).optional().nullable(),
  }),

  /** Marketplace tax config */
  marketplaceTaxConfig: z.object({
    workspace_id: workspaceId,
    config: z.record(
      z.string(),
      z.object({
        tax_rate_percent: z.number().min(0).max(100).optional(),
        shipping_rate_percent: z.number().min(0).max(100).optional(),
      }),
    ),
  }),

  /** Team invite */
  teamInvite: z.object({
    workspace_id: workspaceId,
    email: z.string().email('Invalid email'),
    role: z.enum(['owner', 'manager', 'collaborator', 'mentee']),
    name: z.string().min(1).max(200).optional(),
  }),

  /** Mercado Livre sync */
  mlSync: z.object({
    workspace_id: workspaceId,
    months: z.number().int().min(1).max(24).optional(),
    days: z.number().int().min(1).max(365).optional(),
  }),

  /** ML backfill fees */
  mlBackfillFees: z.object({
    workspace_id: workspaceId,
    month: z.string().regex(/^\d{4}-\d{2}$/, 'month must be YYYY-MM'),
    dry_run: z.boolean().optional(),
    limit: z.number().int().min(1).max(1000).optional(),
    force: z.boolean().optional(),
    start_offset: z.number().int().min(0).optional(),
  }),

  /** Coupon creation */
  createCoupon: z.object({
    workspace_id: workspaceId,
    coupon_code: z.string().min(1).max(50),
    discount_type: z.enum(['percent', 'value']),
    discount_value: z.number().min(0),
    max_uses: z.number().int().min(0).optional(),
  }),

  /** Marketplace orders query */
  marketplaceOrders: z.object({
    workspace_id: workspaceId,
    date_from: isoDate,
    date_to: isoDate,
  }),

  /** ML manual costs upsert */
  marketplaceManualCosts: z.object({
    workspace_id: workspaceId,
    month: z.string().regex(/^\d{4}-\d{2}-01$/, 'month must be YYYY-MM-01'),
    ml_ads_cost: z.number().min(0).default(0),
    ml_fulfillment_cost: z.number().min(0).default(0),
    ml_return_fee: z.number().min(0).default(0),
    ml_other_fees: z.number().min(0).default(0),
    notes: z.string().max(1000).nullable().optional(),
  }),
} as const

// ── Bloco 3: Performance + Influencers (GAP F5) ──

export const b3Schemas = {
  /** Performance metrics query */
  performanceMetrics: z.object({
    workspace_id: workspaceId,
    date_from: isoDate,
    date_to: isoDate,
    include_goals: z.boolean().optional(),
  }),

  /** Performance goals save */
  performanceGoals: z.object({
    workspace_id: workspaceId,
    meta_receita: z.number().min(0).default(0),
    meta_investimento: z.number().min(0).default(0),
    meta_cps: z.number().min(0).default(0),
    meta_conversao: z.number().min(0).default(0),
    meta_ticket: z.number().min(0).default(0),
    meta_roas: z.number().min(0).default(0),
    days_in_month: z.number().int().min(28).max(31).default(30),
    current_day: z.number().int().min(1).max(31).default(1),
  }),

  /** Report generation */
  reportGenerate: z.object({
    workspace_id: workspaceId,
    totals: z.record(z.string(), z.unknown()),
    funnel: z.array(z.unknown()).optional(),
    campaigns: z.array(z.unknown()).optional(),
    period: z.string().max(100).optional(),
  }),

  /** Influencer renewal create */
  renewalCreate: z.object({
    workspace_id: workspaceId,
    influencer_id: z.string().min(1),
    start_date: isoDate,
    end_date: optionalIsoDate.nullable().optional(),
    fee_type: z.string().max(50).optional(),
    monthly_fee: z.number().min(0).optional(),
    commission_pct: z.number().min(0).max(100).optional(),
    notes: z.string().max(2000).nullable().optional(),
  }),

  /** Influencer renewal update */
  renewalUpdate: z.object({
    id: z.string().min(1),
    workspace_id: workspaceId,
    start_date: optionalIsoDate.optional(),
    end_date: optionalIsoDate.nullable().optional(),
    fee_type: z.string().max(50).optional(),
    monthly_fee: z.number().min(0).optional(),
    commission_pct: z.number().min(0).max(100).optional(),
    notes: z.string().max(2000).nullable().optional(),
  }),

  /** Influencer sequences replace */
  sequenceReplace: z.object({
    workspace_id: workspaceId,
    influencer_id: z.string().min(1),
    sequences: z.array(z.object({
      sequence_number: z.number().int().min(1),
      scheduled_date: isoDate,
      content_type: z.string().max(100),
      description: z.string().max(500).optional(),
      status: z.string().max(50).optional(),
      cost: z.number().min(0).optional(),
    })),
  }),

  /** Influencer sequence patch */
  sequencePatch: z.object({
    id: z.string().min(1),
    workspace_id: workspaceId,
    status: z.string().max(50).optional(),
    published_at: z.string().optional().nullable(),
    cost: z.number().min(0).optional(),
  }),
}

// ── Integration schemas (GAP F5) ──

export const integrationSchemas = {
  /** GA4 property selection */
  ga4SelectProperty: z.object({
    workspace_id: workspaceId,
    property_id: z.string().min(1),
    property_name: z.string().max(200).optional(),
  }),

  /** Google Ads account selection */
  googleAdsAccount: z.object({
    workspace_id: workspaceId,
    account_id: z.string().min(1),
    account_name: z.string().max(200).optional(),
  }),

  /** TikTok connect */
  tiktokConnect: z.object({
    workspace_id: workspaceId,
    code: z.string().min(1),
  }),
}

// ── Social schemas (GAP F5) ──

export const socialSchemas = {
  /** Social scan trigger */
  socialScan: z.object({
    workspace_id: workspaceId,
    watchlist_id: z.string().optional(),
    connector: z.string().max(100).optional(),
    platform: z.string().max(100).optional(),
    force: z.boolean().optional(),
    limit: z.number().int().min(1).max(100).optional(),
    posts: z.array(z.unknown()).optional(),
  }),

  /** Social config update */
  socialConfig: z.object({
    workspace_id: workspaceId,
    scan_interval_hours: z.number().int().min(1).max(168).optional(),
    enabled_connectors: z.array(z.string()).optional(),
    sentiment_enabled: z.boolean().optional(),
    ig_hashtags: z.array(z.string()).optional(),
    tiktok_hashtags: z.array(z.string()).optional(),
  }),

  /** Social sync */
  socialSync: z.object({
    workspace_id: workspaceId,
    force: z.boolean().optional(),
  }),

  /** Watchlist create */
  watchlistCreate: z.object({
    workspace_id: workspaceId,
    name: z.string().min(1).max(200),
    description: z.string().max(1000).optional(),
  }),

  /** Watchlist update */
  watchlistUpdate: z.object({
    workspace_id: workspaceId,
    name: z.string().min(1).max(200).optional(),
    description: z.string().max(1000).optional(),
    is_active: z.boolean().optional(),
  }),

  /** Watchlist keyword */
  watchlistKeyword: z.object({
    workspace_id: workspaceId,
    keyword: z.string().min(1).max(200),
    match_type: z.string().max(50).optional(),
    match_mode: z.string().max(50).optional(),
  }),

  /** Watchlist creator */
  watchlistCreator: z.object({
    workspace_id: workspaceId,
    platform: z.string().min(1).max(50),
    handle: z.string().min(1).max(200),
    monitor_type: z.string().max(50).optional(),
  }),

  /** Alert rule */
  alertRule: z.object({
    workspace_id: workspaceId,
    name: z.string().min(1).max(200),
    condition_type: z.string().max(100).optional(),
    rule_type: z.string().max(100).optional(),
    threshold: z.number().optional(),
    is_active: z.boolean().optional(),
    config_json: z.record(z.string(), z.unknown()).optional(),
  }),

  /** Alert action (dismiss/read/archive) */
  alertAction: z.object({
    workspace_id: workspaceId,
    action: z.string().min(1).max(50),
    alert_id: z.string().optional(),
  }),

  /** Delete by workspace_id only */
  workspaceDelete: z.object({
    workspace_id: workspaceId,
    id: z.string().optional(),
  }),

  /** Mention status update */
  mentionStatusUpdate: z.object({
    workspace_id: workspaceId,
    status: z.string().min(1).max(50),
  }),

  /** Mention analyze */
  mentionAnalyze: z.object({
    workspace_id: workspaceId,
    force: z.boolean().optional(),
  }),

  /** Comments ingest */
  commentsIngest: z.object({
    workspace_id: workspaceId,
    mention_id: z.string().optional(),
    comments: z.array(z.object({
      external_id: z.string().min(1),
      text: z.string(),
      author: z.string().optional(),
      posted_at: z.string().optional(),
    })),
  }),

  /** Alert dismiss */
  alertDismiss: z.object({
    workspace_id: workspaceId,
    alert_id: z.string().min(1),
  }),
}

// ── Pipeline schemas (GAP F5) ──

export const pipelineSchemas = {
  /** Pipeline board create */
  pipelineCreate: z.object({
    workspace_id: workspaceId,
    name: z.string().min(1).max(200),
    scope: z.string().max(100).optional(),
  }),

  /** Card create */
  cardCreate: z.object({
    workspace_id: workspaceId,
    board_id: z.string().min(1),
    column_id: z.string().min(1),
    entity_type: z.string().min(1).max(100).optional(),
    entity_id: z.string().min(1).optional(),
    title: z.string().min(1).max(500),
    subtitle: z.string().max(500).optional(),
    description: z.string().max(5000).optional(),
    priority: z.string().max(50).optional(),
    stage: z.string().max(100).optional(),
    score: z.number().optional(),
    metadata_json: z.record(z.string(), z.unknown()).optional(),
  }),

  /** Card move */
  cardMove: z.object({
    workspace_id: workspaceId,
    column_id: z.string().min(1),
    position: z.number().int().min(0).optional(),
    to_stage: z.string().max(100).optional(),
    actor_id: z.string().optional(),
  }),
}

// ── Admin schemas (GAP F5) ──

export const adminSchemas = {
  observerStart: z.object({
    workspace_id: workspaceId.optional(),
    target_workspace_id: workspaceId.optional(),
    reason: z.string().max(500).optional(),
    view_profile: z.string().max(100).optional(),
  }),
  observerStop: z.object({
    session_id: z.string().min(1),
    revoke_all: z.boolean().optional(),
    target_workspace_id: workspaceId.optional(),
  }),
}

// ── Ads Monitorados schemas (GAP F5) ──

export const adsSchemas = {
  linkAd: z.object({
    workspace_id: workspaceId,
    entity_type: z.string().min(1).max(100),
    entity_id: z.string().min(1),
    ad_platform: z.string().max(50).optional(),
    external_ad_id: z.string().max(200).optional(),
    campaign_name: z.string().max(500).optional(),
    adset_name: z.string().max(500).optional(),
    ad_name: z.string().max(500).optional(),
    status: z.string().max(50).optional(),
    metadata_json: z.record(z.string(), z.unknown()).optional(),
  }),
  unlinkAd: z.object({
    id: z.string().min(1),
    workspace_id: workspaceId,
  }),
}

// ── Creator schemas (GAP F5) ──

export const creatorSchemas = {
  creatorMutation: z.object({
    workspace_id: workspaceId,
    canonical_name: z.string().max(200).optional(),
    display_name: z.string().max(200).optional(),
    name: z.string().max(200).optional(),
    handle: z.string().max(200).optional(),
    platform: z.string().max(50).optional(),
    category: z.string().max(100).optional(),
    niche: z.string().max(100).optional(),
    followers_count: z.number().int().min(0).optional(),
    engagement_rate: z.number().min(0).optional(),
    notes: z.string().max(2000).optional().nullable(),
  }).passthrough(),
  creatorHealth: z.object({
    workspace_id: workspaceId,
    force: z.boolean().optional(),
  }),
  mediaKitUpdate: z.object({
    workspace_id: workspaceId,
    auto_generate: z.boolean().optional(),
    headline: z.string().max(500).optional(),
    short_bio: z.string().max(2000).optional(),
    categories: z.array(z.string()).optional(),
    audience_summary: z.string().max(2000).optional(),
    platform_summary_json: z.array(z.unknown()).optional(),
    links_json: z.array(z.unknown()).optional(),
    sections: z.array(z.unknown()).optional(),
  }),
  briefCreate: z.object({
    workspace_id: workspaceId,
    name: z.string().min(1).max(200),
    objective: z.string().max(2000).optional(),
    target_audience: z.string().max(500).optional(),
    platforms: z.array(z.string()).optional(),
    categories: z.array(z.string()).optional(),
    tone: z.string().max(100).optional(),
    budget_range: z.string().max(100).optional(),
    must_have: z.string().max(2000).optional(),
    nice_to_have: z.string().max(2000).optional(),
    status: z.string().max(50).optional(),
  }),
  briefUpdate: z.object({
    id: z.string().min(1),
    workspace_id: workspaceId,
  }).passthrough(),
  matchRequest: z.object({
    workspace_id: workspaceId,
    brief_id: z.string().optional(),
    filters: z.record(z.string(), z.unknown()).optional(),
  }).passthrough(),
}

// ── Sales Forecast schemas (GAP F5) ──

export const forecastSchemas = {
  forecastUpsert: z.object({
    workspace_id: workspaceId,
    year: z.number().int().min(2020).max(2100),
    month: z.number().int().min(1).max(12),
    channel: z.string().min(1).max(100),
    is_realizado: z.boolean().optional(),
    faturamento_bruto: z.number().min(0).optional().nullable(),
    pedidos: z.number().int().min(0).optional().nullable(),
    investimento_midia: z.number().min(0).optional().nullable(),
    imposto_pct: z.number().min(0).max(100).optional().nullable(),
    projected_revenue: z.number().min(0).optional(),
    projected_orders: z.number().int().min(0).optional(),
    projected_ticket: z.number().min(0).optional(),
  }).passthrough(),
  forecastImportMidia: z.object({
    workspace_id: workspaceId,
    year: z.number().int().min(2020).max(2100),
    rows: z.array(z.record(z.string(), z.unknown())).optional(),
  }).passthrough(),
}

// ── Calculator schemas (GAP F5) ──

export const calcSchemas = {
  calculadora: z.object({
    workspace_id: workspaceId,
    inputs: z.record(z.string(), z.unknown()).optional(),
  }).passthrough(),
}

// Re-export zod for convenience
export { z }
