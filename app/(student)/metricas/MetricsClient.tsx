'use client'

import { useMemo } from 'react'
import DOMPurify from 'dompurify'
import Link from 'next/link'

import type { AdsRow, YampiMetricRow, YampiOrderRow } from '@/lib/performance/metrics'
import { fmtCurrency, fmtNumber } from '@/lib/performance/format'
import { useMetricsDashboard, type Tab } from '@/lib/hooks/useMetricsDashboard'
import { MetricsTabs } from '@/components/metricas/MetricsTabs'
import { MetricsHeader } from '@/components/metricas/MetricsHeader'
import { AdsKpiGrid, YampiKpiGrid } from '@/components/metricas/MetricsKpiGrid'
import { AdsChartPanel, YampiChartPanel } from '@/components/metricas/MetricsChartPanel'
import { MetricsCampaignTable } from '@/components/metricas/MetricsCampaignTable'
import { YampiTopProducts, YampiByState, YampiByPayment } from '@/components/metricas/YampiMetricsPanel'
import { InfluencersMetricsPanel } from '@/components/metricas/InfluencersMetricsPanel'
import { DegradationBanner, REPORT_LABELS } from '@/components/shared/DegradationBanner'

export default function MetricsClient({
  workspaceId, isMetaConnected, isGoogleConnected, isYampiConnected, hasGa4,
  metaMetrics, googleMetrics, yampiMetrics, yampiOrders, initialTab,
}: {
  workspaceId: string; isMetaConnected: boolean; isGoogleConnected: boolean; isYampiConnected: boolean; hasGa4?: boolean
  metaMetrics: AdsRow[]; googleMetrics: AdsRow[]; yampiMetrics: YampiMetricRow[]; yampiOrders: YampiOrderRow[]; initialTab?: Tab
}) {
  const d = useMetricsDashboard({ workspaceId, isMetaConnected, isGoogleConnected, isYampiConnected, metaMetrics, googleMetrics, yampiMetrics, yampiOrders, initialTab })
  const connected: Record<Tab, boolean> = { meta: isMetaConnected, google: isGoogleConnected, yampi: isYampiConnected, influenciadores: isYampiConnected }

  // Funnel rendering
  const funnelEl = useMemo(() => {
    if (!d.funnel) return null
    return (
      <div className="bg-bg-card border border-border-gold rounded-xl p-6 card-premium">
        <h3 className="font-sans text-text-primary font-semibold text-lg mb-5">Funil de Conversão</h3>
        <div className="flex items-end justify-between gap-2 h-48 md:h-56">
          {d.funnel.steps.map((step, i) => {
            const maxVal = d.funnel!.steps[0].value || 1
            const pct = maxVal > 0 ? (step.value / maxVal) * 100 : 0
            const isDrop = i === d.funnel!.maxDropIdx
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-2">
                <div className="text-center">
                  <p className={`font-data text-sm font-semibold ${isDrop ? 'text-red-400' : 'text-text-primary'}`}>{fmtNumber(step.value)}</p>
                  <p className="text-text-muted text-[10px]">{step.costLabel}: {fmtCurrency(step.cost)}</p>
                </div>
                <div className={`w-full rounded-t-lg transition-all ${isDrop ? 'bg-red-500/30 border border-red-500/40' : 'bg-brand-gold/20 border border-brand-gold/30'}`} style={{ height: `${Math.max(pct, 8)}%` }} />
                <p className="text-text-muted text-[10px] text-center leading-tight">{step.label}</p>
              </div>
            )
          })}
        </div>
      </div>
    )
  }, [d.funnel])

  // Report rendering — flow-aware
  const reportEl = d.reportMarkdown ? (
    <div className="bg-bg-card border border-border-gold rounded-xl p-6 card-premium">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-sans text-text-primary font-semibold text-lg">Relatório IA</h3>
        {d.reportFallbackUsed && (
          <span className="text-xs px-2 py-1 bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 rounded-md">
            Modo quantitativo — IA indisponível
          </span>
        )}
      </div>
      <div className="prose-report text-text-secondary text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(markdownToHtml(d.reportMarkdown)) }} />
    </div>
  ) : null

  // Report flow degraded banner
  const reportDegradedBanner = (d.reportFlow.degraded || !d.reportFlow.canProceed) && !d.reportMarkdown
    ? <DegradationBanner flow={d.reportFlow} labels={REPORT_LABELS} />
    : null

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <MetricsTabs activeTab={d.activeTab} setActiveTab={d.setActiveTab} forcedTab={d.forcedTab} connected={connected} />

      {/* Not connected */}
      {!d.isConnected && !d.isInfluencersTab && (
        <div className="bg-bg-card border border-border rounded-xl p-16 text-center">
          <p className="font-sans text-text-primary font-semibold text-lg mb-2">Plataforma não conectada</p>
          <p className="text-text-muted mb-4">Conecte a plataforma para ver métricas.</p>
          <Link href="/integracoes" className="inline-block px-5 py-2.5 bg-brand-gold text-bg-base rounded-lg font-semibold hover:opacity-90 transition-opacity cursor-pointer">Conectar</Link>
        </div>
      )}

      {/* Ads tabs (Meta/Google) */}
      {d.isConnected && d.isAdsTab && (
        <>
          <MetricsHeader period={d.period} setPeriod={d.setPeriod} syncing={d.syncing} syncMsg={d.syncMsg} onSync={d.handleSync} onReport={d.handleReport} reportLoading={d.reportLoading} reportDisabled={!d.reportFlow.canProceed} customFrom={d.customFrom} customTo={d.customTo} setCustomFrom={d.setCustomFrom} setCustomTo={d.setCustomTo} applyCustomRange={d.applyCustomRange} />
          {reportDegradedBanner}
          <AdsKpiGrid totals={d.totals} isMeta={d.activeTab === 'meta'} />
          {funnelEl}
          <AdsChartPanel dailyData={d.dailyData} />
          <MetricsCampaignTable campaignData={d.campaignData} isMeta={d.activeTab === 'meta'} sortKey={d.campSortKey} sortAsc={d.campSortAsc} onToggleSort={d.toggleCampSort} />
          {reportEl}
        </>
      )}

      {/* Yampi tab */}
      {d.isConnected && d.activeTab === 'yampi' && (
        <>
          <MetricsHeader period={d.period} setPeriod={d.setPeriod} syncing={d.syncing} syncMsg={d.syncMsg} onSync={d.handleSync} onReport={d.handleReport} reportLoading={d.reportLoading} reportDisabled={true} customFrom={d.customFrom} customTo={d.customTo} setCustomFrom={d.setCustomFrom} setCustomTo={d.setCustomTo} applyCustomRange={d.applyCustomRange} />
          <YampiKpiGrid yampiTotals={d.yampiTotals} />
          <YampiChartPanel yampiDaily={d.yampiDaily} />
          <YampiTopProducts data={d.yampiTopProducts} />
          <YampiByState data={d.yampiByState} />
          <YampiByPayment data={d.yampiByPayment} />
          {d.filteredYampiMetrics.length === 0 && (
            <div className="bg-bg-card border border-border rounded-xl p-16 text-center">
              <p className="text-text-muted">Nenhuma métrica neste período.</p>
              <p className="text-text-muted text-sm mt-1">Clique em Sincronizar para importar dados.</p>
            </div>
          )}
        </>
      )}

      {/* Influenciadores tab */}
      {d.isInfluencersTab && (
        <InfluencersMetricsPanel
          workspaceId={workspaceId}
          yampiConnected={isYampiConnected}
          hasGa4={hasGa4 ?? false}
          initialView={(d.searchParams.get('view') as 'consolidado' | 'macro' | 'micro' | 'ranking') || 'consolidado'}
          viewKey={d.searchParams.get('view') || 'consolidado'}
        />
      )}
    </div>
  )
}

function markdownToHtml(md: string): string {
  return md
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n- /g, '</p><ul><li>')
    .replace(/\n(\d+)\. /g, '</p><ol><li>')
    .replace(/\|(.+)\|/g, (match) => {
      const cells = match.split('|').filter(Boolean).map(c => c.trim())
      return '<tr>' + cells.map(c => `<td>${c}</td>`).join('') + '</tr>'
    })
    .replace(/<\/li>\n?<li>/g, '</li><li>')
}
