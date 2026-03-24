import { KpiCard } from '@/app/(student)/performance/PerformanceComponents'
import type { DerivedMetrics } from '@/lib/performance/dashboard'
import type { Goals, PaceIndicator } from '@/lib/performance/goals'
import { fmtCurrency, fmtNumber, fmtCompact } from '@/lib/performance/format'

type KpiDef = { label: string; value: string; curr: number; prev: number; invertColor?: boolean; source?: string; goalLabel?: string; pace?: PaceIndicator | null }

export function PerformanceKpiGrid({ current, previous, goals, paceMetrics, getPace, getPaceInverted }: {
  current: DerivedMetrics; previous: DerivedMetrics; goals: Goals
  paceMetrics: DerivedMetrics
  getPace: (v: number, g: number, a: boolean) => PaceIndicator | null
  getPaceInverted: (v: number, g: number) => PaceIndicator | null
}) {
  const revenueGoal = goals?.meta_receita ?? 0
  const investmentGoal = goals?.meta_investimento ?? 0
  const kpiRows: KpiDef[][] = [
    [
      { label: 'Receita Captada', value: fmtCurrency(current.receita_captada, 0), curr: current.receita_captada, prev: previous.receita_captada, source: 'Yampi' },
      { label: 'Receita Faturada', value: fmtCurrency(current.receita_faturada, 0), curr: current.receita_faturada, prev: previous.receita_faturada, source: 'Yampi', goalLabel: revenueGoal > 0 ? `Meta: ${fmtCompact(revenueGoal)}/mês` : undefined, pace: getPace(paceMetrics.receita_faturada, revenueGoal, true) },
      { label: 'Taxa Aprovação', value: `${current.approval_rate.toFixed(1)}%`, curr: current.approval_rate, prev: previous.approval_rate, source: 'Calculado' },
      { label: 'Investimento', value: fmtCurrency(current.investimento_total, 0), curr: current.investimento_total, prev: previous.investimento_total, source: 'Meta+Google', invertColor: true, goalLabel: investmentGoal > 0 ? `Meta: ${fmtCompact(investmentGoal)}/mês` : undefined, pace: getPaceInverted(paceMetrics.investimento_total, investmentGoal) },
      { label: 'ROAS', value: `${current.roas.toFixed(2)}x`, curr: current.roas, prev: previous.roas, source: 'Calculado', goalLabel: goals?.meta_roas && goals.meta_roas > 0 ? `Meta: ${goals.meta_roas.toFixed(2)}x` : undefined, pace: getPace(paceMetrics.roas, goals?.meta_roas ?? 0, false) },
    ],
    [
      { label: 'Pedidos Captados', value: fmtNumber(current.orders_captados), curr: current.orders_captados, prev: previous.orders_captados, source: 'Yampi' },
      { label: 'Pedidos Faturados', value: fmtNumber(current.orders_faturados), curr: current.orders_faturados, prev: previous.orders_faturados, source: 'Yampi' },
      { label: 'Ticket Médio', value: fmtCurrency(current.avg_ticket), curr: current.avg_ticket, prev: previous.avg_ticket, source: 'Calculado', goalLabel: goals?.meta_ticket && goals.meta_ticket > 0 ? `Meta: ${fmtCurrency(goals.meta_ticket, 0)}` : undefined, pace: getPace(paceMetrics.avg_ticket, goals?.meta_ticket ?? 0, false) },
      { label: 'CAC', value: fmtCurrency(current.cac), curr: current.cac, prev: previous.cac, invertColor: true, source: 'Calculado' },
      { label: 'Pedidos c/ Cupom', value: `${current.coupon_pct.toFixed(1)}%`, curr: current.coupon_pct, prev: previous.coupon_pct, source: 'Yampi' },
    ],
    [
      { label: current.has_ga4 ? 'Sessões GA4' : 'Sessões', value: fmtNumber(current.total_sessions), curr: current.total_sessions, prev: previous.total_sessions, source: current.has_ga4 ? 'GA4' : 'Shopify' },
      { label: 'Sessões Orgânicas', value: current.has_ga4 ? fmtNumber(current.ga4_organic) : '\u2014', curr: current.ga4_organic, prev: previous.ga4_organic, source: 'GA4' },
      { label: 'Taxa Conversão', value: `${current.conversion_rate.toFixed(2)}%`, curr: current.conversion_rate, prev: previous.conversion_rate, source: 'Calculado', goalLabel: goals?.meta_conversao && goals.meta_conversao > 0 ? `Meta: ${goals.meta_conversao.toFixed(2)}%` : undefined, pace: getPace(paceMetrics.conversion_rate, goals?.meta_conversao ?? 0, false) },
      { label: 'CPS', value: fmtCurrency(current.cps), curr: current.cps, prev: previous.cps, invertColor: true, source: 'Calculado', goalLabel: goals?.meta_cps && goals.meta_cps > 0 ? `Meta: ${fmtCurrency(goals.meta_cps, 2)}` : undefined, pace: getPaceInverted(paceMetrics.cps, goals?.meta_cps ?? 0) },
      { label: 'Aprovação PIX', value: `${current.pix_approval.toFixed(1)}%`, curr: current.pix_approval, prev: previous.pix_approval, source: 'Yampi' },
    ],
  ]
  return <>{kpiRows.map((row, ri) => <div key={ri} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">{row.map((k, i) => <KpiCard key={i} label={k.label} value={k.value} current={k.curr} previous={k.prev} invertColor={k.invertColor} source={k.source} goalLabel={k.goalLabel} pace={k.pace} />)}</div>)}</>
}
