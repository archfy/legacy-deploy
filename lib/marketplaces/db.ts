// ═══════════════════════════════════════════════════════════════════════
// lib/marketplaces/db.ts
// ═══════════════════════════════════════════════════════════════════════
// Typed Supabase helpers for marketplace operations.
//
// All `as` casts are concentrated HERE — routes use typed functions.
// ═══════════════════════════════════════════════════════════════════════

import { createAdminClient } from '@/lib/supabase/admin'
import { MARKETPLACE_REGISTRY } from './marketplace-registry'

// ── RPC return types ──

export type MlMetricsResult = {
  total_revenue: number
  total_orders: number
  total_cancelled: number
  total_units: number
  avg_ticket: number
  total_commission: number
  total_fixed_fee: number
  total_financing_fee: number
  total_frete: number
  total_fees: number
  total_net: number
}

export type MlTopProductResult = {
  title: string
  order_count: number
  total_units: number
  total_revenue: number
  avg_ticket: number
}

export type MarketplaceManualMetricRow = {
  id: string
  workspace_id: string
  marketplace: string
  date: string
  revenue: number
  orders: number
  tax_rate_percent: number
  shipping_rate_percent: number
  ads_investment: number
  other_costs: number
  created_at: string
  updated_at: string
}

export type MarketplaceTaxConfig = Record<string, {
  tax_rate_percent?: number
  shipping_rate_percent?: number
}>

// ── Internal: broad-typed client for custom RPCs/tables ──
// Concentrates the single `as` cast so no route needs it.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type BroadClient = { rpc: (fn: string, params: Record<string, unknown>) => any; from: (table: string) => any }

function getClient(): BroadClient {
  return createAdminClient() as unknown as BroadClient
}

// ── Typed query functions ──

export async function fetchMlMetrics(
  workspaceId: string,
  dateFrom: string,
  dateTo: string,
): Promise<{ data: MlMetricsResult | null; error: { message: string } | null }> {
  const { data, error } = await getClient().rpc('get_ml_metrics', {
    p_workspace_id: workspaceId,
    p_date_from: dateFrom,
    p_date_to: dateTo,
  })
  return { data: data as MlMetricsResult | null, error }
}

export async function fetchMlTopProducts(
  workspaceId: string,
  dateFrom: string,
  dateTo: string,
): Promise<{ data: MlTopProductResult[] | null; error: { message: string } | null }> {
  const { data, error } = await getClient().rpc('get_ml_top_products', {
    p_workspace_id: workspaceId,
    p_date_from: dateFrom,
    p_date_to: dateTo,
  })
  return { data: (data ?? []) as MlTopProductResult[], error }
}

export async function fetchManualMetrics(
  workspaceId: string,
  dateFrom: string,
  dateTo: string,
): Promise<{ data: MarketplaceManualMetricRow[]; error: { message: string } | null }> {
  const { data, error } = await getClient().from('marketplace_manual_metrics')
    .select('id, workspace_id, marketplace, date, revenue, orders, tax_rate_percent, shipping_rate_percent, ads_investment, other_costs, created_at, updated_at')
    .eq('workspace_id', workspaceId)
    .gte('date', dateFrom)
    .lte('date', dateTo)
  return { data: (data ?? []) as MarketplaceManualMetricRow[], error }
}

export async function fetchTaxConfig(
  workspaceId: string,
): Promise<MarketplaceTaxConfig> {
  const { data } = await createAdminClient()
    .from('workspaces')
    .select('marketplace_tax_config')
    .eq('id', workspaceId)
    .single()
  const row = data as { marketplace_tax_config?: MarketplaceTaxConfig } | null
  return row?.marketplace_tax_config ?? {}
}

// ── Inventory ──

export type InventoryItemRow = {
  item_id: string
  sku: string | null
  title: string
  available_qty: number
  sold_qty: number
  price: number
  inventory_id: string | null
  logistic_type: string | null
  health: number | null
  listing_type_id: string | null
  thumbnail: string | null
  updated_at: string | null
}

export async function fetchInventoryItems(
  workspaceId: string,
): Promise<{ data: InventoryItemRow[]; error: { message: string } | null }> {
  const { data, error } = await getClient()
    .from(MARKETPLACE_REGISTRY.mercadolivre.tables.auto_inventory!)
    .select('item_id, sku, title, available_qty, sold_qty, price, inventory_id, logistic_type, health, listing_type_id, thumbnail, updated_at')
    .eq('workspace_id', workspaceId)
    .order('available_qty', { ascending: true })
  return { data: (data ?? []) as InventoryItemRow[], error }
}

// ── Manual costs ──

export type ManualCostRow = {
  id: string
  workspace_id: string
  month: string
  ml_ads_cost: number
  ml_fulfillment_cost: number
  ml_return_fee: number
  ml_other_fees: number
  notes: string | null
  created_at: string
  updated_at: string
}

const ML_COSTS_TABLE = MARKETPLACE_REGISTRY.mercadolivre.tables.manual_costs!
const ML_MANUAL_COST_COLS = 'id, workspace_id, month, ml_ads_cost, ml_fulfillment_cost, ml_return_fee, ml_other_fees, notes, created_at, updated_at'

export async function fetchManualCosts(
  workspaceId: string,
  monthFrom: string,
  monthTo: string,
): Promise<{ data: ManualCostRow[]; error: { message: string } | null }> {
  const { data, error } = await getClient()
    .from(ML_COSTS_TABLE)
    .select(ML_MANUAL_COST_COLS)
    .eq('workspace_id', workspaceId)
    .gte('month', monthFrom)
    .lte('month', monthTo)
    .order('month', { ascending: true })
  return { data: (data ?? []) as ManualCostRow[], error }
}

export async function upsertManualCosts(
  row: {
    workspace_id: string; month: string
    ml_ads_cost: number; ml_fulfillment_cost: number
    ml_return_fee: number; ml_other_fees: number
    notes?: string | null
  },
): Promise<{ data: ManualCostRow | null; error: { message: string } | null }> {
  const { data, error } = await getClient()
    .from(ML_COSTS_TABLE)
    .upsert(
      { ...row, notes: row.notes ?? null, updated_at: new Date().toISOString() },
      { onConflict: 'workspace_id,month' },
    )
    .select(ML_MANUAL_COST_COLS)
    .single()
  return { data: data as ManualCostRow | null, error }
}

// ── Claims (for page.tsx server component) ──

export type ClaimRow = {
  claim_id: string
  order_id: string | null
  type: string | null
  status: string | null
  reason: string | null
  amount: number | null
  created_at_ml: string | null
}

export async function fetchMlClaims(
  workspaceId: string,
): Promise<ClaimRow[]> {
  const { data } = await getClient()
    .from(MARKETPLACE_REGISTRY.mercadolivre.tables.auto_claims!)
    .select('claim_id, order_id, type, status, reason, amount, created_at_ml')
    .eq('workspace_id', workspaceId)
  return (data ?? []) as ClaimRow[]
}

export async function fetchInventorySummary(
  workspaceId: string,
): Promise<{ total_items: number; total_stock: number }> {
  const { data } = await getClient()
    .from(MARKETPLACE_REGISTRY.mercadolivre.tables.auto_inventory!)
    .select('available_qty')
    .eq('workspace_id', workspaceId)
  const items = (data ?? []) as { available_qty: number }[]
  return {
    total_items: items.length,
    total_stock: items.reduce((sum, item) => sum + (item.available_qty || 0), 0),
  }
}

// ── Connection check ──

export async function isAutoMarketplaceConnected(
  workspaceId: string,
  syncableStatuses: readonly string[],
): Promise<boolean> {
  const provider = MARKETPLACE_REGISTRY.mercadolivre.integration_provider
  const { data } = await createAdminClient()
    .from('workspace_integrations')
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('provider', provider!)
    .in('status', [...syncableStatuses])
    .single()
  return !!data
}
