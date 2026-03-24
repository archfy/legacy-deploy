// ═══════════════════════════════════════════════════════════════════════
// lib/performance/format.ts
// Canonical formatters for Block 3 — Performance Intelligence.
// Used by Métricas, Performance, and Influencers Ops.
// ═══════════════════════════════════════════════════════════════════════

export function fmtCurrency(v: number, decimals = 2): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency', currency: 'BRL',
    minimumFractionDigits: decimals, maximumFractionDigits: decimals,
  }).format(v)
}

export function fmtNumber(v: number): string {
  return new Intl.NumberFormat('pt-BR').format(v)
}

export function fmtCompact(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}k`
  return v.toFixed(0)
}

export function fmtPct(v: number, decimals = 2): string {
  return `${v.toFixed(decimals)}%`
}

export function fmtDateBR(d: string): string {
  if (!d) return ''
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

export function n(v: unknown): number {
  return Number(v) || 0
}

export function round2(v: number): number {
  return Math.round(v * 100) / 100
}
