// ═══════════════════════════════════════════════════════════════════════
// lib/marketplaces/utils.ts
// ═══════════════════════════════════════════════════════════════════════
// Shared utilities for marketplace routes and UI.
// Single source: toYMD, getDateRange, formatBRL.
// ═══════════════════════════════════════════════════════════════════════

/** Format a Date as YYYY-MM-DD in São Paulo timezone */
export function toYMD(d: Date): string {
  return d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
}

export type ConsolidatedPeriod = 'today' | 'yesterday' | '7d' | '14d' | '30d' | '90d' | 'month' | 'mes_atual' | 'custom'

const DAYS_MAP: Record<string, number> = { '7d': 7, '14d': 14, '30d': 30, '90d': 90 }

/**
 * Get date range for any period.
 *
 * Period equivalence: 'mes_atual' and 'month' produce identical results
 * (first day of current month → today). The client uses 'mes_atual' (PT-BR UI),
 * the API accepts both. This is intentional — not a bug.
 *
 * For 'custom', pass date_from/date_to explicitly.
 */
export function getConsolidatedDateRange(
  period: ConsolidatedPeriod,
  customFrom?: string,
  customTo?: string,
): { date_from: string; date_to: string } {
  const today = toYMD(new Date())
  if (period === 'today') return { date_from: today, date_to: today }
  if (period === 'yesterday') {
    const y = new Date(); y.setDate(y.getDate() - 1)
    return { date_from: toYMD(y), date_to: toYMD(y) }
  }
  if (period === 'month' || period === 'mes_atual') return { date_from: today.slice(0, 7) + '-01', date_to: today }
  if (period === 'custom' && customFrom && customTo) return { date_from: customFrom, date_to: customTo }
  const days = DAYS_MAP[period] ?? 7
  const since = new Date(); since.setDate(since.getDate() - days)
  return { date_from: toYMD(since), date_to: today }
}

/** Format number as BRL currency */
export function formatBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
