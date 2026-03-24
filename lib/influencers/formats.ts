// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/formats.ts
// Influencer-specific formatting and UTM helpers.
// ═══════════════════════════════════════════════════════════════════════

// Re-export shared formatters for convenience
export { fmtCurrency as fmtBRL, fmtNumber as fmtNum, fmtDateBR } from '@/lib/performance/format'

export type ViewType = 'consolidado' | 'macro' | 'micro' | 'ranking'

export const VIEWS: { key: ViewType; label: string }[] = [
  { key: 'consolidado', label: 'Consolidado' },
  { key: 'macro', label: 'Macro' },
  { key: 'micro', label: 'Micro' },
  { key: 'ranking', label: 'Ranking' },
]

export function buildUtmFullUrl(url: string, source: string, medium: string, campaign: string): string | null {
  if (!url.trim()) return null
  try {
    const base = url.startsWith('http') ? url : `https://${url}`
    const u = new URL(base)
    if (source) u.searchParams.set('utm_source', source)
    if (medium) u.searchParams.set('utm_medium', medium)
    if (campaign) u.searchParams.set('utm_campaign', campaign)
    return u.toString()
  } catch {
    return null
  }
}

export function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

export function getCurrentMonth(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
