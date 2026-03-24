// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/orders.ts
// Order tracking for Influencers Ops subdomain.
// Extracted from routes: orders, preview, performance.
// ═══════════════════════════════════════════════════════════════════════

import { createAdminClient } from '@/lib/supabase/admin'
import type { YampiOrders } from '@/lib/types/app-database'
import { PAID_STATUSES, type CouponOrder } from './performance'

/**
 * Fetch paid orders with coupon codes for a workspace + date range.
 * Handles pagination internally.
 */
export async function fetchCouponOrders(workspaceId: string, dateFrom: string, dateTo: string): Promise<CouponOrder[]> {
  const allOrders: CouponOrder[] = []
  let offset = 0
  const PAGE = 1000
  while (true) {
    const { data, error } = await createAdminClient()
      .from('yampi_orders')
      .select('coupon_code, revenue, order_id, date, status')
      .eq('workspace_id', workspaceId)
      .gte('date', dateFrom)
      .lte('date', dateTo)
      .in('status', PAID_STATUSES)
      .not('coupon_code', 'is', null)
      .range(offset, offset + PAGE - 1)
    if (error) throw new Error(error.message)
    allOrders.push(...((data ?? []) as CouponOrder[]))
    if (!data || data.length < PAGE) break
    offset += PAGE
  }
  return allOrders
}

/**
 * Fetch recent orders for a specific coupon code.
 */
export async function fetchOrdersByCoupon(
  workspaceId: string, couponCode: string,
  opts?: { dateFrom?: string; dateTo?: string; limit?: number },
) {
  let query = createAdminClient()
    .from('yampi_orders')
    .select('order_id, date, revenue, status')
    .eq('workspace_id', workspaceId)
    .ilike('coupon_code', couponCode)
    .in('status', PAID_STATUSES)
    .order('date', { ascending: false })
    .limit(opts?.limit ?? 10)

  if (opts?.dateFrom) query = query.gte('date', opts.dateFrom)
  if (opts?.dateTo) query = query.lte('date', opts.dateTo)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []) as Pick<YampiOrders, 'order_id' | 'date' | 'revenue' | 'status'>[]
}

/**
 * Preview: count + revenue for a coupon code (all time, paid only).
 */
export async function previewCoupon(workspaceId: string, couponCode: string) {
  const { data, error } = await createAdminClient()
    .from('yampi_orders')
    .select('revenue')
    .eq('workspace_id', workspaceId)
    .ilike('coupon_code', couponCode)
    .in('status', PAID_STATUSES)

  if (error) throw new Error(error.message)
  const rows = (data ?? []) as Pick<YampiOrders, 'revenue'>[]
  return {
    orders: rows.length,
    revenue: Math.round(rows.reduce((s, o) => s + Number(o.revenue || 0), 0) * 100) / 100,
  }
}
