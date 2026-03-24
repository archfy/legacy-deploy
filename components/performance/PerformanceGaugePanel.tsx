import { GaugeCard } from '@/app/(student)/performance/PerformanceComponents'

export function PerformanceGaugePanel({ revenueGoal, investmentGoal, dailyRevenueAvg, dailyRevenueTarget, dailyInvestmentAvg, dailyInvestmentTarget, mtdReceita, mtdInvestimento, projectedRevenue, projectedInvestment }: {
  revenueGoal: number; investmentGoal: number
  dailyRevenueAvg: number; dailyRevenueTarget: number
  dailyInvestmentAvg: number; dailyInvestmentTarget: number
  mtdReceita: number; mtdInvestimento: number
  projectedRevenue: number; projectedInvestment: number
}) {
  if (revenueGoal <= 0 && investmentGoal <= 0) return null
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {revenueGoal > 0 && <GaugeCard label="Meta de Receita Diária" current={dailyRevenueAvg} target={dailyRevenueTarget} totalCurrent={mtdReceita} totalTarget={revenueGoal} projected={projectedRevenue} unit="R$" />}
      {investmentGoal > 0 && <GaugeCard label="Meta de Investimento Diário" current={dailyInvestmentAvg} target={dailyInvestmentTarget} totalCurrent={mtdInvestimento} totalTarget={investmentGoal} projected={projectedInvestment} unit="R$" invertProjection />}
    </div>
  )
}
