'use client'

import { usePerformanceDashboard } from '@/lib/hooks/usePerformanceDashboard'
import { PerformanceHeader } from '@/components/performance/PerformanceHeader'
import { PerformanceKpiGrid } from '@/components/performance/PerformanceKpiGrid'
import { PerformanceGaugePanel } from '@/components/performance/PerformanceGaugePanel'
import { PerformanceInsightsPanel } from '@/components/performance/PerformanceInsightsPanel'
import { PerformanceProjectionPanel } from '@/components/performance/PerformanceProjectionPanel'
import { PerformanceGoalsPanel } from '@/components/performance/PerformanceGoalsPanel'
import { SyncModal } from '@/components/performance/SyncModal'
import { GoalsModal } from '@/components/performance/GoalsModal'

import { logPerformance } from '@/lib/performance/observability'
import { DegradationBanner, PERF_DASHBOARD_LABELS } from '@/components/shared/DegradationBanner'

type Props = { workspaceId: string; currentDay: number; daysInMonth: number; currentMonthLabel: string }

export default function PerformanceDashboardClient(props: Props) {
  const d = usePerformanceDashboard(props)

  return (
    <div className="space-y-6">
      <PerformanceHeader
        currentDay={d.currentDay} daysInMonth={d.daysInMonth} currentMonthLabel={props.currentMonthLabel} prevMonthLabel={d.prevMonthLabel}
        period={d.period} setPeriod={d.setPeriod} isStale={d.isStale} goals={d.goals} ga4SyncLabel={d.ga4SyncLabel} hasGa4={d.current.has_ga4}
        onSyncClick={() => d.setShowSyncModal(true)} onGoalsClick={() => { logPerformance('performance_goals_modal_opened', { workspace_id: d.workspaceId }); d.setShowGoalsModal(true) }}
        customFrom={d.customFrom} customTo={d.customTo} setCustomFrom={d.setCustomFrom} setCustomTo={d.setCustomTo} applyCustomRange={d.applyCustomRange}
      />

      {/* Flow-based degradation banners */}
      <DegradationBanner flow={d.flows.dashboard} labels={PERF_DASHBOARD_LABELS} />
      {d.goalsPersistError && (
        <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-lg px-4 py-3 text-sm text-yellow-300">
          ⚠ As metas não puderam ser salvas no banco. Suas alterações estão ativas localmente.
        </div>
      )}

      {/* Loading skeleton */}
      {d.loading && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="kpi-card animate-pulse"><div className="h-3 w-16 bg-bg-hover rounded mb-2" /><div className="h-5 w-20 bg-bg-hover rounded mb-1" /><div className="h-3 w-12 bg-bg-hover rounded" /></div>
          ))}
        </div>
      )}

      {/* Gauge charts */}
      {!d.loading && <PerformanceGaugePanel
        revenueGoal={d.revenueGoal} investmentGoal={d.investmentGoal}
        dailyRevenueAvg={d.proj.dailyRevenueAvg} dailyRevenueTarget={d.proj.dailyRevenueTarget}
        dailyInvestmentAvg={d.proj.dailyInvestmentAvg} dailyInvestmentTarget={d.proj.dailyInvestmentTarget}
        mtdReceita={d.mtdMetrics.receita_faturada} mtdInvestimento={d.mtdMetrics.investimento_total}
        projectedRevenue={d.proj.projectedRevenue} projectedInvestment={d.proj.projectedInvestment}
      />}

      {/* Goals summary panel */}
      {!d.loading && d.goals && <PerformanceGoalsPanel
        goals={d.goals}
        revenueGoal={d.revenueGoal}
        investmentGoal={d.investmentGoal}
        paceRevenue={d.getPace(d.paceMetrics.receita_faturada, d.revenueGoal, true)}
        paceInvestment={d.getPaceInverted(d.paceMetrics.investimento_total, d.investmentGoal)}
      />}

      {/* KPI Grid */}
      {!d.loading && <PerformanceKpiGrid
        current={d.current} previous={d.previous} goals={d.goals}
        paceMetrics={d.paceMetrics} getPace={d.getPace} getPaceInverted={d.getPaceInverted}
      />}

      {/* Insights */}
      {!d.loading && <PerformanceInsightsPanel insights={d.insights} show={d.showInsights} onToggle={() => d.setShowInsights(!d.showInsights)} />}

      {/* Projection */}
      {!d.loading && (d.revenueGoal > 0 || d.mtdMetrics.receita_faturada > 0) && (
        <PerformanceProjectionPanel
          projectedRevenue={d.proj.projectedRevenue} projectedInvestment={d.proj.projectedInvestment}
          projectedRoas={d.proj.projectedInvestment > 0 ? `${(d.proj.projectedRevenue / d.proj.projectedInvestment).toFixed(2)}x` : '\u2014'}
          projectedOrders={Math.round((d.mtdMetrics.orders_faturados / Math.max(d.currentDay, 1)) * d.daysInMonth)}
        />
      )}

      {/* Modals */}
      {d.showSyncModal && <SyncModal workspaceId={d.workspaceId} integrations={d.integrations} onClose={() => d.setShowSyncModal(false)} onSyncComplete={d.onSyncComplete} />}
      {d.showGoalsModal && <GoalsModal currentGoals={d.goals} planGoals={d.planGoals} daysInMonth={d.daysInMonth} currentDay={d.currentDay} onSave={d.saveGoals} onClose={() => d.setShowGoalsModal(false)} />}
    </div>
  )
}
