// ═══════════════════════════════════════════════════════════════════════
// lib/performance/goals.ts
// Goals, pace, and projections for Block 3 — Performance subdomain.
// Extracted from PerformanceDashboardClient.tsx.
// ═══════════════════════════════════════════════════════════════════════

export type Goals = {
  meta_receita: number
  meta_investimento: number
  meta_cps: number
  meta_conversao: number
  meta_ticket: number
  meta_roas: number
  days_in_month: number
  current_day: number
} | null

export type PaceIndicator = { emoji: string; label: string; color: string }

/**
 * Compute pace indicator for accumulative metrics (revenue, investment).
 * Compares daily rate vs daily goal.
 */
export function getPace(currentVal: number, goalVal: number, isAccum: boolean, currentDay: number, daysInMonth: number): PaceIndicator | null {
  if (goalVal <= 0) return null
  let ratio: number
  if (isAccum) {
    const dailyCurrent = currentDay > 0 ? currentVal / currentDay : 0
    const dailyGoal = goalVal / daysInMonth
    ratio = dailyGoal > 0 ? dailyCurrent / dailyGoal : 0
  } else {
    ratio = goalVal > 0 ? currentVal / goalVal : 0
  }
  if (ratio >= 1) return { emoji: '\u{1F7E2}', label: `+${((ratio - 1) * 100).toFixed(0)}% acima`, color: 'text-green-400' }
  if (ratio >= 0.8) return { emoji: '\u{1F7E1}', label: `${((1 - ratio) * 100).toFixed(0)}% abaixo`, color: 'text-yellow-400' }
  return { emoji: '\u{1F534}', label: `${((1 - ratio) * 100).toFixed(0)}% abaixo`, color: 'text-red-400' }
}

/**
 * Pace for cost metrics (inverted: lower is better).
 */
export function getPaceInverted(currentVal: number, goalVal: number): PaceIndicator | null {
  if (goalVal <= 0 || currentVal <= 0) return null
  const ratio = currentVal / goalVal
  if (ratio <= 1) return { emoji: '\u{1F7E2}', label: `${((1 - ratio) * 100).toFixed(0)}% abaixo`, color: 'text-green-400' }
  if (ratio <= 1.2) return { emoji: '\u{1F7E1}', label: `+${((ratio - 1) * 100).toFixed(0)}% acima`, color: 'text-yellow-400' }
  return { emoji: '\u{1F534}', label: `+${((ratio - 1) * 100).toFixed(0)}% acima`, color: 'text-red-400' }
}

export type Projections = {
  dailyRevenueTarget: number
  dailyInvestmentTarget: number
  dailyRevenueAvg: number
  dailyInvestmentAvg: number
  projectedRevenue: number
  projectedInvestment: number
}

export function computeProjections(
  goals: Goals, mtdReceita: number, mtdInvestimento: number,
  currentDay: number, daysInMonth: number,
): Projections {
  const revenueGoal = goals?.meta_receita ?? 0
  const investmentGoal = goals?.meta_investimento ?? 0
  const dailyRevenueTarget = revenueGoal > 0 ? revenueGoal / daysInMonth : 0
  const dailyInvestmentTarget = investmentGoal > 0 ? investmentGoal / daysInMonth : 0
  const dailyRevenueAvg = currentDay > 0 ? mtdReceita / currentDay : 0
  const dailyInvestmentAvg = currentDay > 0 ? mtdInvestimento / currentDay : 0
  return {
    dailyRevenueTarget,
    dailyInvestmentTarget,
    dailyRevenueAvg,
    dailyInvestmentAvg,
    projectedRevenue: dailyRevenueAvg * daysInMonth,
    projectedInvestment: dailyInvestmentAvg * daysInMonth,
  }
}
