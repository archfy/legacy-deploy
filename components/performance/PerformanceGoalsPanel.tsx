'use client'
import type { Goals, PaceIndicator } from '@/lib/performance/goals'
import { fmtCurrency, fmtCompact } from '@/lib/performance/format'

export function PerformanceGoalsPanel({ goals, revenueGoal, investmentGoal, paceRevenue, paceInvestment }: {
  goals: Goals; revenueGoal: number; investmentGoal: number
  paceRevenue: PaceIndicator | null; paceInvestment: PaceIndicator | null
}) {
  if (!goals) return null
  return (
    <div className="bg-bg-card border border-border-gold rounded-xl p-5 card-premium">
      <h3 className="font-sans text-text-primary font-semibold text-sm mb-3">Metas Mensais</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
        {revenueGoal > 0 && (
          <div>
            <p className="text-text-muted mb-0.5">Receita</p>
            <p className="text-text-primary font-data font-semibold">{fmtCompact(revenueGoal)}</p>
            {paceRevenue && <p className={`text-[10px] mt-0.5 ${paceRevenue.color}`}>{paceRevenue.emoji} {paceRevenue.label}</p>}
          </div>
        )}
        {investmentGoal > 0 && (
          <div>
            <p className="text-text-muted mb-0.5">Investimento</p>
            <p className="text-text-primary font-data font-semibold">{fmtCompact(investmentGoal)}</p>
            {paceInvestment && <p className={`text-[10px] mt-0.5 ${paceInvestment.color}`}>{paceInvestment.emoji} {paceInvestment.label}</p>}
          </div>
        )}
        {goals.meta_roas > 0 && <div><p className="text-text-muted mb-0.5">ROAS</p><p className="text-text-primary font-data font-semibold">{goals.meta_roas.toFixed(2)}x</p></div>}
        {goals.meta_ticket > 0 && <div><p className="text-text-muted mb-0.5">Ticket</p><p className="text-text-primary font-data font-semibold">{fmtCurrency(goals.meta_ticket, 0)}</p></div>}
        {goals.meta_conversao > 0 && <div><p className="text-text-muted mb-0.5">Conversão</p><p className="text-text-primary font-data font-semibold">{goals.meta_conversao.toFixed(2)}%</p></div>}
        {goals.meta_cps > 0 && <div><p className="text-text-muted mb-0.5">CPS</p><p className="text-text-primary font-data font-semibold">{fmtCurrency(goals.meta_cps)}</p></div>}
      </div>
    </div>
  )
}
