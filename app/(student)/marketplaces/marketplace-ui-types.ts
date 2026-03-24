import type { MarketplaceId } from '@/lib/marketplaces/types'

export type Metrics = {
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

export type ManualCosts = {
  ml_ads_cost: number
  ml_fulfillment_cost: number
  ml_return_fee: number
  ml_other_fees: number
}

export type TopProduct = {
  title: string
  order_count: number
  total_units: number
  total_revenue: number
  avg_ticket: number
}

export type Claim = {
  claim_id: string
  order_id: string | null
  type: string
  status: string
  reason: string
  amount: number
  created_at_ml: string | null
}

export type InventorySummary = {
  total_items: number
  total_stock: number
}

export type InventoryItem = {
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

export type Tab = MarketplaceId
export type MlSubTab = 'vendas' | 'estoque'
export type SortKey = 'sku' | 'title' | 'available_qty' | 'sold_qty' | 'price' | 'health'
export type SortDir = 'asc' | 'desc'

export type Period = 'today' | 'yesterday' | '7d' | '14d' | '30d' | '90d' | 'mes_atual' | 'custom'

export const PERIODS: { key: Period; label: string }[] = [
  { key: 'today', label: 'Hoje' },
  { key: 'yesterday', label: 'Ontem' },
  { key: '7d', label: '7 dias' },
  { key: '14d', label: '14 dias' },
  { key: '30d', label: '30 dias' },
  { key: '90d', label: '90 dias' },
  { key: 'mes_atual', label: 'Mês Atual' },
  { key: 'custom', label: 'Personalizado' },
]

export const EMPTY_METRICS: Metrics = {
  total_revenue: 0, total_orders: 0, total_cancelled: 0, total_units: 0,
  avg_ticket: 0, total_commission: 0, total_fixed_fee: 0, total_financing_fee: 0,
  total_frete: 0, total_fees: 0, total_net: 0,
}

export const EMPTY_MANUAL: ManualCosts = {
  ml_ads_cost: 0, ml_fulfillment_cost: 0, ml_return_fee: 0, ml_other_fees: 0,
}

export type GroupedInventoryItem = InventoryItem & { _group_count: number; _group_items: InventoryItem[] }
