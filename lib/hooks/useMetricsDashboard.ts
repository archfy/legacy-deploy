'use client'

import { useState, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { type AdsRow, type YampiMetricRow, type YampiOrderRow, type CampSortKey, aggregateDailyAds, aggregateCampaigns, computeAdsTotals, computeFunnel, computeYampiTotals, aggregateYampiDaily, aggregateYampiTopProducts, aggregateYampiByState, aggregateYampiByPayment } from '@/lib/performance/metrics'
import { type Period, PERIODS_FULL as PERIODS, filterByPeriod, todayStr } from '@/lib/performance/periods'
import { snapshotGenerateReport } from '@/lib/performance/flows'

export type Tab = 'meta' | 'google' | 'yampi' | 'influenciadores'
const VALID_TABS: Tab[] = ['meta', 'google', 'yampi', 'influenciadores']

export function useMetricsDashboard(opts: {
  workspaceId: string
  isMetaConnected: boolean; isGoogleConnected: boolean; isYampiConnected: boolean
  metaMetrics: AdsRow[]; googleMetrics: AdsRow[]
  yampiMetrics: YampiMetricRow[]; yampiOrders: YampiOrderRow[]
  initialTab?: Tab
}) {
  const { workspaceId, isMetaConnected, isGoogleConnected, isYampiConnected, metaMetrics, googleMetrics, yampiMetrics, yampiOrders, initialTab } = opts

  // ── URL: read ONCE on mount, then local state governs ──────────────
  const searchParams = useSearchParams()
  const urlTabOnMount = (() => {
    const q = searchParams.get('tab')
    return q && VALID_TABS.includes(q as Tab) ? q as Tab : null
  })()
  const forcedTab = urlTabOnMount ?? initialTab ?? null

  // ── Tab state: priority = URL on mount > prop > 'meta' ─────────────
  const [activeTab, setActiveTabInternal] = useState<Tab>(() => urlTabOnMount ?? initialTab ?? 'meta')

  function setActiveTab(t: Tab) {
    setActiveTabInternal(t)
    try { window.history.replaceState(null, '', `/metricas?tab=${t}`) } catch {}
  }

  // ── Period state ───────────────────────────────────────────────────
  const [period, setPeriod] = useState<Period>('30d')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [appliedFrom, setAppliedFrom] = useState('')
  const [appliedTo, setAppliedTo] = useState('')

  const [metaSyncing, setMetaSyncing] = useState(false)
  const [metaSyncMsg, setMetaSyncMsg] = useState('')
  const [googleSyncing, setGoogleSyncing] = useState(false)
  const [googleSyncMsg, setGoogleSyncMsg] = useState('')
  const [yampiSyncing, setYampiSyncing] = useState(false)
  const [yampiSyncMsg, setYampiSyncMsg] = useState('')

  const [reportLoading, setReportLoading] = useState(false)
  const [reportMarkdown, setReportMarkdown] = useState('')
  const [reportFallbackUsed, setReportFallbackUsed] = useState(false)

  const [campSortKey, setCampSortKey] = useState<CampSortKey>('roas')
  const [campSortAsc, setCampSortAsc] = useState(false)

  // ── Derived from activeTab (local state, NOT URL) ──────────────────
  const isAdsTab = activeTab === 'meta' || activeTab === 'google'
  const isInfluencersTab = activeTab === 'influenciadores'
  const isConnected = activeTab === 'meta' ? isMetaConnected : activeTab === 'google' ? isGoogleConnected : isYampiConnected
  const syncing = activeTab === 'meta' ? metaSyncing : activeTab === 'google' ? googleSyncing : yampiSyncing
  const syncMsg = activeTab === 'meta' ? metaSyncMsg : activeTab === 'google' ? googleSyncMsg : yampiSyncMsg

  // ── Ads data ───────────────────────────────────────────────────────
  const adsMetrics = activeTab === 'meta' ? metaMetrics : googleMetrics
  const filteredAds = useMemo(() => filterByPeriod(adsMetrics, period, appliedFrom, appliedTo), [adsMetrics, period, appliedFrom, appliedTo])
  const dailyData = useMemo(() => aggregateDailyAds(filteredAds), [filteredAds])
  const campaignData = useMemo(() => aggregateCampaigns(filteredAds), [filteredAds])
  const totals = useMemo(() => computeAdsTotals(dailyData, filteredAds), [dailyData, filteredAds])
  const funnel = useMemo(() => activeTab !== 'meta' ? null : computeFunnel(totals), [totals, activeTab])

  // ── Yampi data ─────────────────────────────────────────────────────
  const filteredYampiMetrics = useMemo(() => filterByPeriod(yampiMetrics, period, appliedFrom, appliedTo), [yampiMetrics, period, appliedFrom, appliedTo])
  const filteredYampiOrders = useMemo(() => filterByPeriod(yampiOrders, period, appliedFrom, appliedTo), [yampiOrders, period, appliedFrom, appliedTo])
  const yampiTotals = useMemo(() => computeYampiTotals(filteredYampiMetrics), [filteredYampiMetrics])
  const yampiDaily = useMemo(() => aggregateYampiDaily(filteredYampiOrders), [filteredYampiOrders])
  const yampiTopProducts = useMemo(() => aggregateYampiTopProducts(filteredYampiOrders), [filteredYampiOrders])
  const yampiByState = useMemo(() => aggregateYampiByState(filteredYampiOrders), [filteredYampiOrders])
  const yampiByPayment = useMemo(() => aggregateYampiByPayment(filteredYampiOrders), [filteredYampiOrders])

  function toggleCampSort(key: CampSortKey) {
    if (campSortKey === key) setCampSortAsc(!campSortAsc)
    else { setCampSortKey(key); setCampSortAsc(false) }
  }

  function applyCustomRange() { setAppliedFrom(customFrom); setAppliedTo(customTo) }

  function daysAgoDateStr(days: number) {
    const d = new Date(); d.setDate(d.getDate() - days)
    return d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  }

  async function handleSync() {
    const dateFrom = daysAgoDateStr(180)
    const dateTo = todayStr()
    const endpointMap: Record<string, string> = { meta: '/api/integrations/meta/sync', google: '/api/integrations/google-ads/sync', yampi: '/api/integrations/yampi/sync' }
    const setSyncing = activeTab === 'meta' ? setMetaSyncing : activeTab === 'google' ? setGoogleSyncing : setYampiSyncing
    const setMsg = activeTab === 'meta' ? setMetaSyncMsg : activeTab === 'google' ? setGoogleSyncMsg : setYampiSyncMsg
    setSyncing(true); setMsg('')
    try {
      const res = await fetch(endpointMap[activeTab] ?? endpointMap.meta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ workspace_id: workspaceId, date_from: dateFrom, date_to: dateTo }) })
      const data = await res.json()
      if (data.error) setMsg(`Erro: ${data.error}`)
      else { setMsg(`${data.synced ?? data.total_orders ?? 0} sincronizados. Recarregando...`); window.location.reload(); return }
    } catch { setMsg('Erro ao sincronizar.') }
    setSyncing(false)
  }

  async function handleReport() {
    // Gate: check flow readiness before calling
    const reportFlow = snapshotGenerateReport({
      hasData: totals.spend > 0 || totals.revenue > 0,
      hasSpendOrRevenue: totals.spend > 0 || totals.revenue > 0,
      anthropicLastFailed: reportFallbackUsed,
    })
    if (!reportFlow.canProceed) {
      setReportMarkdown('**Dados insuficientes para gerar relatório.** Aguarde a sincronização dos dados.')
      return
    }

    setReportLoading(true); setReportMarkdown('')
    try {
      const res = await fetch('/api/metricas/relatorio', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ workspace_id: workspaceId, totals, funnel: funnel?.steps ?? [], campaigns: campaignData.slice(0, 15).map(c => { const cpc = activeTab === 'meta' ? (c.outbound_clicks > 0 ? c.spend / c.outbound_clicks : 0) : (c.clicks > 0 ? c.spend / c.clicks : 0); return { name: c.name, spend: c.spend, revenue: c.revenue, roas: c.spend > 0 ? c.revenue / c.spend : 0, cpa: c.conversions > 0 ? c.spend / c.conversions : 0, cpc, conversions: c.conversions } }), period: PERIODS.find(p => p.key === period)?.label ?? period }) })
      const data = await res.json()
      if (data.fallback) {
        setReportFallbackUsed(true)
        setReportMarkdown(data.report)
      } else if (data.error || data.ok === false) {
        setReportFallbackUsed(true)
        setReportMarkdown(`**Erro:** ${data.message || data.error}`)
      } else {
        setReportFallbackUsed(false)
        setReportMarkdown(data.report)
      }
    } catch {
      setReportFallbackUsed(true)
      setReportMarkdown('**Erro ao gerar relatório.** Tente novamente em alguns instantes.')
    }
    setReportLoading(false)
  }

  // ── Flow snapshot for report (exposed to surface) ──────────────────
  const reportFlow = snapshotGenerateReport({
    hasData: totals.spend > 0 || totals.revenue > 0,
    hasSpendOrRevenue: totals.spend > 0 || totals.revenue > 0,
    anthropicLastFailed: reportFallbackUsed,
  })

  return {
    // State (activeTab = local truth, URL is mirror)
    activeTab, setActiveTab, period, setPeriod, customFrom, setCustomFrom, customTo, setCustomTo, appliedFrom, appliedTo, applyCustomRange,
    forcedTab, isAdsTab, isInfluencersTab, isConnected, syncing, syncMsg,
    campSortKey, campSortAsc, toggleCampSort,
    reportLoading, reportMarkdown, reportFallbackUsed, reportFlow,
    // Ads computed
    filteredAds, dailyData, campaignData, totals, funnel,
    // Yampi computed
    filteredYampiMetrics, filteredYampiOrders, yampiTotals, yampiDaily, yampiTopProducts, yampiByState, yampiByPayment,
    // Actions
    handleSync, handleReport,
    // Pass-through
    searchParams, workspaceId, isMetaConnected, isGoogleConnected, isYampiConnected,
  }
}
