'use server'

import { createAdminClient } from '@/lib/supabase/admin'

// ============================================================
// GET METRICS SUMMARY — for agent context injection
// ============================================================
// Queries all actual metric tables (ads_metrics, ecommerce_metrics,
// yampi_metrics, ga4_metrics) and returns aggregated summary per provider.
//
// This is the ONLY function exported from this file.
// All sync/connect/disconnect operations use API routes, not server actions.
// ============================================================

type MetricSummary = Record<string, number>

export async function getMetricsSummary(
  workspaceId: string,
  days = 30,
): Promise<Record<string, MetricSummary> | null> {
  const supabase = createAdminClient()

  const since = new Date()
  since.setDate(since.getDate() - days)
  const sinceStr = since.toISOString().split('T')[0]

  const summary: Record<string, MetricSummary> = {}

  // ── ads_metrics: meta_ads, google_ads ──
  const { data: adsRows } = await supabase
    .from('ads_metrics')
    .select('provider, spend, impressions, clicks, conversions, revenue, cpc, cpm, ctr')
    .eq('workspace_id', workspaceId)
    .gte('date', sinceStr)

  if (adsRows) {
    for (const row of adsRows) {
      const pid = row.provider as string
      if (!summary[pid]) summary[pid] = {}
      summary[pid].spend = (summary[pid].spend ?? 0) + Number(row.spend ?? 0)
      summary[pid].impressions = (summary[pid].impressions ?? 0) + Number(row.impressions ?? 0)
      summary[pid].clicks = (summary[pid].clicks ?? 0) + Number(row.clicks ?? 0)
      summary[pid].conversions = (summary[pid].conversions ?? 0) + Number(row.conversions ?? 0)
      summary[pid].revenue = (summary[pid].revenue ?? 0) + Number(row.revenue ?? 0)
      summary[pid].cpc = Number(row.cpc ?? 0) // last value, not sum
      summary[pid].cpm = Number(row.cpm ?? 0)
      summary[pid].ctr = Number(row.ctr ?? 0)
    }
  }

  // ── ecommerce_metrics: shopify ──
  const { data: ecomRows } = await supabase
    .from('ecommerce_metrics')
    .select('provider, revenue, orders, items_sold, avg_ticket')
    .eq('workspace_id', workspaceId)
    .gte('date', sinceStr)

  if (ecomRows) {
    for (const row of ecomRows) {
      const pid = row.provider as string
      if (!summary[pid]) summary[pid] = {}
      summary[pid].revenue = (summary[pid].revenue ?? 0) + Number(row.revenue ?? 0)
      summary[pid].orders = (summary[pid].orders ?? 0) + Number(row.orders ?? 0)
      summary[pid].items_sold = (summary[pid].items_sold ?? 0) + Number(row.items_sold ?? 0)
      summary[pid].avg_ticket = Number(row.avg_ticket ?? 0)
    }
  }

  // ── yampi_metrics ──
  const { data: yampiRows } = await supabase
    .from('yampi_metrics')
    .select('revenue, orders, avg_ticket, checkout_conversion, pix_approval_rate')
    .eq('workspace_id', workspaceId)
    .gte('date', sinceStr)

  if (yampiRows && yampiRows.length > 0) {
    summary.yampi = {}
    for (const row of yampiRows) {
      summary.yampi.revenue = (summary.yampi.revenue ?? 0) + Number(row.revenue ?? 0)
      summary.yampi.orders = (summary.yampi.orders ?? 0) + Number(row.orders ?? 0)
      summary.yampi.avg_ticket = Number(row.avg_ticket ?? 0)
      summary.yampi.checkout_conversion = Number(row.checkout_conversion ?? 0)
      summary.yampi.pix_approval_rate = Number(row.pix_approval_rate ?? 0)
    }
  }

  // ── ga4_metrics ──
  const { data: ga4Rows } = await supabase
    .from('ga4_metrics')
    .select('sessions, organic_sessions, paid_sessions')
    .eq('workspace_id', workspaceId)
    .gte('date', sinceStr)

  if (ga4Rows && ga4Rows.length > 0) {
    summary.ga4 = {}
    for (const row of ga4Rows) {
      summary.ga4.sessions = (summary.ga4.sessions ?? 0) + Number(row.sessions ?? 0)
      summary.ga4.organic_sessions = (summary.ga4.organic_sessions ?? 0) + Number(row.organic_sessions ?? 0)
      summary.ga4.paid_sessions = (summary.ga4.paid_sessions ?? 0) + Number(row.paid_sessions ?? 0)
    }
  }

  return Object.keys(summary).length > 0 ? summary : null
}
