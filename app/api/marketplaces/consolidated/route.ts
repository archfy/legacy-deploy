import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'
import { marketplaceErrorResponse, MK_INPUT_001_MISSING_WORKSPACE, MK_DATA_001_FETCH_FAILED, MK_AUTH_001_PERMISSION_DENIED } from '@/lib/marketplaces/errors'
import { MANUAL_MARKETPLACE_IDS, MARKETPLACE_REGISTRY } from '@/lib/marketplaces/marketplace-registry'
import { getConsolidatedDateRange, type ConsolidatedPeriod } from '@/lib/marketplaces/utils'
import { hasCapability } from '@/lib/marketplaces/capabilities'
import { fetchMlMetrics, fetchManualMetrics, fetchTaxConfig } from '@/lib/marketplaces/db'
import { computeMarketplaceHealth, detectAutoManualDrift } from '@/lib/marketplaces/health-model'
import { aggregateAlerts } from '@/lib/marketplaces/alerts'
import { processAlerts } from '@/lib/marketplaces/incident-policy'
import type { MarketplaceId } from '@/lib/marketplaces/types'
import { logHealthAssessment, logAutoManualDrift, logConsolidationTelemetry, logAlerts, logEscalation } from '@/lib/marketplaces/observability'

export async function GET(req: NextRequest) {
  logIntegration('marketplaces_consolidated_get_called', {})
  const { searchParams } = new URL(req.url)
  const workspace_id = searchParams.get('workspace_id')
  const period = (searchParams.get('period') || '7d') as ConsolidatedPeriod
  const customFrom = searchParams.get('date_from') || undefined
  const customTo = searchParams.get('date_to') || undefined
  if (!workspace_id) return marketplaceErrorResponse(MK_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return marketplaceErrorResponse({ code: 'MK-AUTH-002', userMessage: 'Não foi possível verificar seu acesso. Faça login novamente.', opsMessage: String(auth.error), retryable: true }, auth.status)
  if (!checkPermission(auth, 'marketplaces')) return marketplaceErrorResponse(MK_AUTH_001_PERMISSION_DENIED, 403)

  const { date_from, date_to } = getConsolidatedDateRange(period, customFrom, customTo)
  const fetchStart = Date.now()

  // 1. Auto marketplace data (ML) — governed by capabilities
  const { data: mlData } = await fetchMlMetrics(auth.workspaceId, date_from, date_to)

  // 2. Manual marketplace metrics
  const { data: manualRows, error: manualErr } = await fetchManualMetrics(auth.workspaceId, date_from, date_to)
  if (manualErr) return marketplaceErrorResponse(MK_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(manualErr) })

  // 3. Tax config
  const taxConfig = await fetchTaxConfig(auth.workspaceId)
  const fetchDuration = Date.now() - fetchStart

  // 4. Aggregate manual data by marketplace
  const manualByMarketplace: Record<string, {
    revenue: number; orders: number; taxCost: number; shippingCost: number;
    adsInvestment: number; otherCosts: number; lastUpdate: string | null
  }> = {}

  for (const row of manualRows) {
    const mk = row.marketplace
    if (!manualByMarketplace[mk]) {
      manualByMarketplace[mk] = { revenue: 0, orders: 0, taxCost: 0, shippingCost: 0, adsInvestment: 0, otherCosts: 0, lastUpdate: null }
    }
    const agg = manualByMarketplace[mk]
    const rev = Number(row.revenue || 0)
    agg.revenue += rev
    agg.orders += Number(row.orders || 0)
    agg.taxCost += rev * (Number(row.tax_rate_percent || 0) / 100)
    agg.shippingCost += rev * (Number(row.shipping_rate_percent || 0) / 100)
    agg.adsInvestment += Number(row.ads_investment || 0)
    agg.otherCosts += Number(row.other_costs || 0)
    if (!agg.lastUpdate || row.updated_at > agg.lastUpdate) agg.lastUpdate = row.updated_at
  }

  // 5. Build marketplace results — governed by registry
  type MarketplaceResult = {
    marketplace: string; grossRevenue: number; netRevenue: number; orders: number;
    avgTicket: number; totalCosts: number; contributionMargin: number; auto: boolean
  }
  const marketplaces: MarketplaceResult[] = []

  // Auto: ML — only if capabilities say orders=auto
  if (hasCapability('mercadolivre', 'orders', 'auto')) {
    const mlRevenue = Number(mlData?.total_revenue || 0)
    const mlNet = Number(mlData?.total_net || 0)
    const mlOrders = Number(mlData?.total_orders || 0)
    marketplaces.push({
      marketplace: 'mercadolivre',
      grossRevenue: mlRevenue,
      netRevenue: mlNet,
      orders: mlOrders,
      avgTicket: mlOrders > 0 ? mlRevenue / mlOrders : 0,
      totalCosts: mlRevenue - mlNet,
      contributionMargin: mlRevenue > 0 ? (mlNet / mlRevenue) * 100 : 0,
      auto: true,
    })
  }

  // Manual marketplaces — from registry, not hardcoded
  for (const mk of MANUAL_MARKETPLACE_IDS) {
    const agg = manualByMarketplace[mk]
    if (!agg) {
      marketplaces.push({
        marketplace: mk, grossRevenue: 0, netRevenue: 0, orders: 0,
        avgTicket: 0, totalCosts: 0, contributionMargin: 0, auto: false,
      })
      continue
    }
    const totalCosts = agg.taxCost + agg.shippingCost + agg.adsInvestment + agg.otherCosts
    const netRevenue = agg.revenue - totalCosts
    marketplaces.push({
      marketplace: mk,
      grossRevenue: agg.revenue,
      netRevenue,
      orders: agg.orders,
      avgTicket: agg.orders > 0 ? agg.revenue / agg.orders : 0,
      totalCosts,
      contributionMargin: agg.revenue > 0 ? (netRevenue / agg.revenue) * 100 : 0,
      auto: false,
    })
  }

  // 6. Totals
  const totals = marketplaces.reduce((acc, m) => ({
    grossRevenue: acc.grossRevenue + m.grossRevenue,
    netRevenue: acc.netRevenue + m.netRevenue,
    orders: acc.orders + m.orders,
    totalCosts: acc.totalCosts + m.totalCosts,
  }), { grossRevenue: 0, netRevenue: 0, orders: 0, totalCosts: 0 })

  // 7. Health per marketplace — governed by health model (all active subdomains)
  const health = marketplaces.map((m) => {
    const mkId = m.marketplace as MarketplaceId
    const entry = MARKETPLACE_REGISTRY[mkId]
    if (!entry) return null
    const manualAgg = manualByMarketplace[mkId]
    const lastDataUpdate = m.auto ? new Date().toISOString() : (manualAgg?.lastUpdate ?? null)
    const hasTaxConfig = !!(taxConfig as Record<string, unknown>)[mkId]

    return computeMarketplaceHealth(mkId, {
      orders: {
        lastUpdate: lastDataUpdate,
        hasData: m.orders > 0,
      },
      costs: {
        lastUpdate: lastDataUpdate,
        hasData: m.totalCosts > 0 || m.auto,
      },
      // tax_config: only relevant for manual marketplaces (ML has none)
      ...(entry.capabilities.tax_config === 'manual' ? {
        tax_config: { lastUpdate: hasTaxConfig ? new Date().toISOString() : null, hasData: hasTaxConfig },
      } : {}),
    })
  }).filter(Boolean)

  // Compute aggregate reliability — governs how much the frontend trusts the numbers
  // trustworthy = no marketplace has stale or error data
  // empty marketplaces are "incomplete" (missing data), not "untrustworthy" (bad data)
  const validHealths = health.filter(Boolean)
  const freshCount = validHealths.filter(h => h!.status === 'fresh').length
  const reliability = validHealths.length > 0 ? freshCount / validHealths.length : 0
  const hasStaleOrError = validHealths.some(h => h!.status === 'stale' || h!.status === 'error')

  // Log health per marketplace (with severity)
  for (const h of health) {
    if (h) logHealthAssessment(auth.workspaceId, h.marketplace, h.status, h.completeness, h.severity, h.staleDays)
  }

  // Detect auto/manual revenue drift (ML revenue vs any manual entry for ML)
  const mlRow = marketplaces.find(m => m.marketplace === 'mercadolivre')
  const mlManual = manualByMarketplace['mercadolivre']
  if (mlRow && mlManual) {
    const drift = detectAutoManualDrift(mlRow.grossRevenue, mlManual.revenue, 'mercadolivre')
    if (drift) logAutoManualDrift(auth.workspaceId, 'mercadolivre', drift.driftPercent, mlRow.grossRevenue, mlManual.revenue, drift.severity)
  }

  // Compute alerts — first-class operational incidents
  const drifts: { marketplace: string; driftPercent: number; autoRevenue: number; manualRevenue: number }[] = []
  if (mlRow && mlManual) {
    const d = detectAutoManualDrift(mlRow.grossRevenue, mlManual.revenue, 'mercadolivre')
    if (d) drifts.push({ marketplace: 'mercadolivre', driftPercent: d.driftPercent, autoRevenue: mlRow.grossRevenue, manualRevenue: mlManual.revenue })
  }
  const alerts = aggregateAlerts(validHealths as import('@/lib/marketplaces/types').MarketplaceHealth[], drifts)

  // Telemetry summary
  const staleCount = validHealths.filter(h => h!.status === 'stale').length
  const emptyCount = validHealths.filter(h => h!.status === 'empty').length
  const errorCount = validHealths.filter(h => h!.status === 'error').length
  const criticalCount = validHealths.filter(h => h!.severity === 'critical').length
  logConsolidationTelemetry(auth.workspaceId, {
    totalMarketplaces: marketplaces.length,
    freshCount, staleCount, emptyCount, errorCount, criticalCount,
    reliability, duration_ms: fetchDuration,
  })

  // Apply escalation policy + record in incident counters
  const processedAlerts = processAlerts(alerts)
  if (processedAlerts.length > 0) {
    logAlerts(auth.workspaceId, processedAlerts)
    for (const a of processedAlerts) {
      if (a.escalation.escalated) {
        logEscalation(auth.workspaceId, a.marketplace, a.code, a.escalation.originalSeverity, a.escalation.finalSeverity, a.escalation.reason!, a.escalation.recentCount)
      }
    }
  }

  return NextResponse.json({
    marketplaces,
    totals: {
      ...totals,
      avgTicket: totals.orders > 0 ? totals.grossRevenue / totals.orders : 0,
      contributionMargin: totals.grossRevenue > 0 ? (totals.netRevenue / totals.grossRevenue) * 100 : 0,
    },
    health,
    reliability: { score: reliability, fresh: freshCount, total: validHealths.length, trustworthy: !hasStaleOrError },
    alerts: processedAlerts,
    taxConfig,
    period,
    date_from,
    date_to,
  })
}
