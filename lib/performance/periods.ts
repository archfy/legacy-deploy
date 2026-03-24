// ═══════════════════════════════════════════════════════════════════════
// lib/performance/periods.ts
// Canonical period resolution for Block 3 — Performance Intelligence.
// Single source of truth: Métricas, Performance, and Influencers Ops
// all resolve periods through these functions.
// ═══════════════════════════════════════════════════════════════════════

export type Period = 'today' | 'yesterday' | '7d' | '14d' | '21d' | '30d' | '90d' | 'mes_atual' | 'custom'

export type PeriodOption = { key: Period; label: string }

export const PERIODS_FULL: PeriodOption[] = [
  { key: 'today', label: 'Hoje' },
  { key: 'yesterday', label: 'Ontem' },
  { key: '7d', label: '7 dias' },
  { key: '14d', label: '14 dias' },
  { key: '21d', label: '21 dias' },
  { key: '30d', label: '30 dias' },
  { key: 'mes_atual', label: 'Mês Atual' },
  { key: 'custom', label: 'Personalizado' },
]

export const PERIODS_INFLUENCERS: PeriodOption[] = [
  { key: 'mes_atual', label: 'Mês Atual' },
  { key: '7d', label: '7 dias' },
  { key: '14d', label: '14 dias' },
  { key: '30d', label: '30 dias' },
  { key: '90d', label: '90 dias' },
  { key: 'custom', label: 'Personalizado' },
]

const DAYS_MAP: Record<string, number> = {
  '7d': 7, '14d': 14, '21d': 21, '30d': 30, '90d': 90,
}

export function toDateStr(d: Date): string {
  return d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
}

export function todayStr(): string {
  return toDateStr(new Date())
}

export function nowMs(): number {
  return new Date().getTime()
}

export function getBrazilNow(): Date {
  return new Date(nowMs() - 3 * 60 * 60 * 1000)
}

export interface DateRange {
  date_from: string
  date_to: string
}

export function resolvePeriod(period: Period, customFrom?: string, customTo?: string): DateRange {
  const today = todayStr()
  if (period === 'today') return { date_from: today, date_to: today }
  if (period === 'yesterday') {
    const y = new Date(); y.setDate(y.getDate() - 1)
    const ys = toDateStr(y)
    return { date_from: ys, date_to: ys }
  }
  if (period === 'mes_atual') return { date_from: today.slice(0, 7) + '-01', date_to: today }
  if (period === 'custom' && customFrom && customTo) return { date_from: customFrom, date_to: customTo }
  const days = DAYS_MAP[period] ?? 30
  const since = new Date(); since.setDate(since.getDate() - days)
  return { date_from: toDateStr(since), date_to: today }
}

export function resolveComparison(period: Period, range: DateRange): DateRange {
  const from = new Date(range.date_from + 'T12:00:00Z')
  const to = new Date(range.date_to + 'T12:00:00Z')
  const spanMs = to.getTime() - from.getTime()
  const spanDays = Math.round(spanMs / 86400000) + 1

  if (period === 'mes_atual') {
    const brNow = getBrazilNow()
    const currentDay = brNow.getUTCDate()
    const prevMonth = new Date(Date.UTC(brNow.getUTCFullYear(), brNow.getUTCMonth() - 1, 1))
    const daysInPrev = new Date(Date.UTC(prevMonth.getUTCFullYear(), prevMonth.getUTCMonth() + 1, 0)).getUTCDate()
    const compDay = Math.min(currentDay, daysInPrev)
    const compFrom = `${prevMonth.getUTCFullYear()}-${String(prevMonth.getUTCMonth() + 1).padStart(2, '0')}-01`
    const compTo = `${prevMonth.getUTCFullYear()}-${String(prevMonth.getUTCMonth() + 1).padStart(2, '0')}-${String(compDay).padStart(2, '0')}`
    return { date_from: compFrom, date_to: compTo }
  }

  const prevTo = new Date(from.getTime() - 86400000)
  const prevFrom = new Date(prevTo.getTime() - (spanDays - 1) * 86400000)
  return { date_from: toDateStr(prevFrom), date_to: toDateStr(prevTo) }
}

/** Filter array of dated rows by period (client-side). */
export function filterByPeriod<T extends { date: string }>(
  data: T[], period: Period, appliedFrom: string, appliedTo: string,
): T[] {
  const today = todayStr()
  const normalize = (d: string) => d?.slice(0, 10) ?? ''
  if (period === 'today') return data.filter(r => normalize(r.date) === today)
  if (period === 'yesterday') {
    const y = new Date(); y.setDate(y.getDate() - 1)
    return data.filter(r => normalize(r.date) === toDateStr(y))
  }
  if (period === 'mes_atual') {
    const firstDay = today.slice(0, 7) + '-01'
    return data.filter(r => normalize(r.date) >= firstDay && normalize(r.date) <= today)
  }
  if (period === 'custom' && appliedFrom && appliedTo) {
    return data.filter(r => normalize(r.date) >= appliedFrom && normalize(r.date) <= appliedTo)
  }
  const days = DAYS_MAP[period] ?? 30
  const since = new Date(); since.setDate(since.getDate() - days)
  const sinceStr = toDateStr(since)
  return data.filter(r => normalize(r.date) >= sinceStr && normalize(r.date) <= today)
}
