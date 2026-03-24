import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8')

describe('GAP F2 closure — hooks governed by readiness model', () => {
  it('useInfluencersOps no longer hardcodes hasGa4Integration: true', () => {
    const src = read('lib/hooks/useInfluencersOps.ts')
    expect(src).not.toContain('hasGa4Integration: true')
    expect(src).toContain('hasGa4Integration = false')
    expect(src).toContain('hasGa4Integration,')
  })

  it('useInfluencersOps GA4 effect is gated by flow snapshot', () => {
    const src = read('lib/hooks/useInfluencersOps.ts')
    expect(src).toContain('snapshotFetchGa4Attribution')
    expect(src).toContain('if (!ga4Flow.canProceed) return')
  })

  it('useInfluencersOps exposes flows not depReady', () => {
    const src = read('lib/hooks/useInfluencersOps.ts')
    expect(src).not.toContain('depReady')
    expect(src).toContain('status, flows,')
    expect(src).toContain('couponFlow')
    expect(src).toContain('ordersFlow')
  })

  it('useMetricsDashboard gates handleReport by reportFlow.canProceed', () => {
    const src = read('lib/hooks/useMetricsDashboard.ts')
    expect(src).toContain('snapshotGenerateReport')
    expect(src).toContain('if (!reportFlow.canProceed)')
    expect(src).toContain('reportFallbackUsed')
    expect(src).toContain('reportFlow,')
  })

  it('useMetricsDashboard tracks reportFallbackUsed from API response', () => {
    const src = read('lib/hooks/useMetricsDashboard.ts')
    expect(src).toContain('data.fallback')
    expect(src).toContain('setReportFallbackUsed(true)')
    expect(src).toContain('setReportFallbackUsed(false)')
  })

  it('usePerformanceDashboard exposes flows not depReady', () => {
    const src = read('lib/hooks/usePerformanceDashboard.ts')
    expect(src).not.toContain('depReady')
    expect(src).toContain('flows, //')
    expect(src).toContain('snapshotLoadPerformanceDashboard')
    expect(src).toContain('snapshotSyncGa4')
  })
})

describe('GAP F2 closure — surfaces use flows.* for real UX gating', () => {
  it('MetricsClient gates report by reportFlow.canProceed, not filteredAds', () => {
    const src = read('app/(student)/metricas/MetricsClient.tsx')
    expect(src).not.toContain('reportDisabled={d.filteredAds.length === 0}')
    expect(src).toContain('reportDisabled={!d.reportFlow.canProceed}')
  })

  it('MetricsClient shows fallback badge when reportFallbackUsed', () => {
    const src = read('app/(student)/metricas/MetricsClient.tsx')
    expect(src).toContain('d.reportFallbackUsed')
    expect(src).toContain('IA indisponível')
  })

  it('MetricsClient uses DegradationBanner for report flow', () => {
    const src = read('app/(student)/metricas/MetricsClient.tsx')
    expect(src).toContain('DegradationBanner')
    expect(src).toContain('REPORT_LABELS')
    expect(src).toContain('d.reportFlow')
  })

  it('PerformanceDashboardClient uses DegradationBanner with per-dependency labels', () => {
    const src = read('app/(student)/performance/PerformanceDashboardClient.tsx')
    expect(src).toContain('DegradationBanner')
    expect(src).toContain('PERF_DASHBOARD_LABELS')
    expect(src).toContain('d.flows.dashboard')
  })

  it('PerformanceDashboardClient shows goalsPersistError banner', () => {
    const src = read('app/(student)/performance/PerformanceDashboardClient.tsx')
    expect(src).toContain('d.goalsPersistError')
    expect(src).toContain('metas não puderam ser salvas')
  })

  it('InfluencersTab uses DegradationBanner per provider', () => {
    const src = read('app/(student)/metricas/InfluencersTab.tsx')
    expect(src).toContain('DegradationBanner')
    expect(src).toContain('INF_COUPON_LABELS')
    expect(src).toContain('INF_ORDERS_LABELS')
    expect(src).toContain('INF_GA4_LABELS')
    expect(src).toContain('d.flows.coupon')
    expect(src).toContain('d.flows.orders')
    expect(src).toContain('d.flows.ga4')
  })

  it('InfluencersTab gates handleYampiSync by performance flow', () => {
    const src = read('app/(student)/metricas/InfluencersTab.tsx')
    expect(src).toContain('d.flows.performance.canProceed')
  })

  it('InfluencersTab gates previewCoupon by orders flow', () => {
    const src = read('app/(student)/metricas/InfluencersTab.tsx')
    expect(src).toContain('d.flows.orders.canProceed')
  })

  it('InfluencersTab passes hasGa4 prop from parent', () => {
    const src = read('app/(student)/metricas/InfluencersTab.tsx')
    expect(src).toContain('hasGa4')
    expect(src).toContain('hasGa4Integration: hasGa4')
  })
})

describe('GAP F2 closure — simplifications eliminated', () => {
  it('no hasGa4Integration: true anywhere in hooks', () => {
    const files = [
      'lib/hooks/useInfluencersOps.ts',
      'lib/hooks/usePerformanceDashboard.ts',
      'lib/hooks/useMetricsDashboard.ts',
    ]
    for (const f of files) {
      expect(read(f)).not.toContain('hasGa4Integration: true')
    }
  })

  it('GA4 integration status flows from page to hook via props', () => {
    const page = read('app/(student)/metricas/page.tsx')
    expect(page).toContain('hasGa4')
    expect(page).toContain("provider', 'ga4'")

    const client = read('app/(student)/metricas/MetricsClient.tsx')
    expect(client).toContain('hasGa4')

    const panel = read('components/metricas/InfluencersMetricsPanel.tsx')
    expect(panel).toContain('hasGa4')

    const tab = read('app/(student)/metricas/InfluencersTab.tsx')
    expect(tab).toContain('hasGa4Integration: hasGa4')
  })

  it('flows.ts snapshots use real dependency checks, not hardcodes', () => {
    const perfFlows = read('lib/performance/flows.ts')
    expect(perfFlows).toContain('checkAnthropicReady()')
    expect(perfFlows).toContain('checkFlowReadiness')

    const infFlows = read('lib/influencers/flows.ts')
    expect(infFlows).toContain('checkYampiReady')
    expect(infFlows).toContain('checkInfGa4Ready')
    expect(infFlows).toContain('checkFlowReadiness')
  })
})

describe('DegradationBanner — label coverage', () => {
  it('DegradationBanner component exists with correct exports', () => {
    const src = read('components/shared/DegradationBanner.tsx')
    expect(src).toContain('export function DegradationBanner')
    expect(src).toContain('export const PERF_DASHBOARD_LABELS')
    expect(src).toContain('export const REPORT_LABELS')
    expect(src).toContain('export const INF_GA4_LABELS')
    expect(src).toContain('export const INF_COUPON_LABELS')
    expect(src).toContain('export const INF_ORDERS_LABELS')
    expect(src).toContain('export const PERF_GA4_SYNC_LABELS')
  })

  it('label sets cover all dependency states', () => {
    const src = read('components/shared/DegradationBanner.tsx')
    // Each label set should have at least unavailable or not_configured
    expect(src).toContain("supabase_metrics_rpc")
    expect(src).toContain("ga4_attribution")
    expect(src).toContain("anthropic_report")
    expect(src).toContain("yampi_coupon_api")
    expect(src).toContain("yampi_orders_data")
    expect(src).toContain("workspace_integrations")
  })

  it('DegradationBanner renders nothing when flow is healthy', () => {
    const src = read('components/shared/DegradationBanner.tsx')
    expect(src).toContain('if (!flow.degraded && flow.canProceed) return null')
  })

  it('DegradationBanner renders blockers as red, warnings as yellow', () => {
    const src = read('components/shared/DegradationBanner.tsx')
    expect(src).toContain('flow.blockers')
    expect(src).toContain('flow.warnings')
    expect(src).toContain('text-red-300')
    expect(src).toContain('text-yellow-300')
  })
})

describe('GAP F3 closure — surface uses mutation services, not raw fetch', () => {
  const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../app/(student)/metricas/InfluencersTab.tsx'), 'utf-8')

  it('handleSave uses saveInfluencerMutation, not raw fetch', () => {
    expect(src).toContain('saveInfluencerMutation')
    // Should not have raw fetch to /api/influencers inside handleSave
    const handleSaveBlock = src.slice(src.indexOf('async function handleSave'), src.indexOf('async function handleToggleActive'))
    expect(handleSaveBlock).not.toContain("fetch('/api/influencers'")
  })

  it('handleSave uses saveSequencesMutation for sequences', () => {
    expect(src).toContain('saveSequencesMutation')
    const handleSaveBlock = src.slice(src.indexOf('async function handleSave'), src.indexOf('async function handleToggleActive'))
    expect(handleSaveBlock).not.toContain("fetch('/api/influencers/sequences'")
  })

  it('handleSave manages mutation state lifecycle', () => {
    const handleSaveBlock = src.slice(src.indexOf('async function handleSave'), src.indexOf('async function handleToggleActive'))
    expect(handleSaveBlock).toContain('startMutation')
    expect(handleSaveBlock).toContain('succeedMutation')
    expect(handleSaveBlock).toContain('failMutation')
  })

  it('handleSave surfaces idempotent replay to user', () => {
    expect(src).toContain('idempotent_replay')
    expect(src).toContain('Já salvo anteriormente')
  })

  it('handleToggleActive uses saveInfluencerMutation', () => {
    const block = src.slice(src.indexOf('async function handleToggleActive'), src.indexOf('function openRenewalModal'))
    expect(block).toContain('saveInfluencerMutation')
    expect(block).not.toContain("fetch('/api/influencers'")
  })

  it('handleRenewalSave uses saveRenewalMutation', () => {
    const block = src.slice(src.indexOf('async function handleRenewalSave'), src.indexOf('async function handleYampiSync'))
    expect(block).toContain('saveRenewalMutation')
    expect(block).not.toContain("fetch('/api/influencers/renewals'")
  })

  it('handleRenewalSave surfaces idempotent replay', () => {
    expect(src).toContain('Renovação já registrada')
  })

  it('handleYampiSync uses triggerSyncMutation', () => {
    const block = src.slice(src.indexOf('async function handleYampiSync'), src.indexOf('async function previewCoupon'))
    expect(block).toContain('triggerSyncMutation')
    expect(block).not.toContain("fetch('/api/integrations/yampi/sync'")
  })

  it('no raw fetch to mutation endpoints remains', () => {
    // All mutation endpoints should go through services
    expect(src).not.toContain("fetch('/api/influencers',")
    expect(src).not.toContain("fetch('/api/influencers/renewals'")
    expect(src).not.toContain("fetch('/api/integrations/yampi/sync'")
    // sequences are handled by saveSequencesMutation
    expect(src).not.toContain("fetch('/api/influencers/sequences'")
  })
})
