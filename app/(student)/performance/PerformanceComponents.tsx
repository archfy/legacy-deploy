// ============================================================
// Performance Dashboard — reusable UI sub-components
// Extracted from PerformanceDashboardClient.tsx (GAP-14)
// ============================================================

import { fmtCurrency, fmtCompact } from './performance-utils'

// ── KpiCard ──

export function KpiCard({
  label, value, current, previous, invertColor, source, goalLabel, pace,
}: {
  label: string; value: string; current: number; previous: number
  invertColor?: boolean; source?: string
  goalLabel?: string; pace?: { emoji: string; label: string; color: string } | null
}) {
  const bothHaveData = current > 0 && previous > 0
  let pct = 0
  let direction: 'up' | 'down' | 'neutral' = 'neutral'

  if (bothHaveData) {
    pct = ((current - previous) / previous) * 100
    direction = pct > 0 ? 'up' : pct < 0 ? 'down' : 'neutral'
  }

  const isPositive = invertColor ? direction === 'down' : direction === 'up'
  const isNegative = invertColor ? direction === 'up' : direction === 'down'
  const hasPace = pace && goalLabel

  return (
    <div className={`kpi-card ${hasPace ? 'pb-2' : ''}`}>
      <div className="flex items-start justify-between mb-1.5">
        <p className="text-text-muted text-[10px] font-medium tracking-wide uppercase truncate flex-1">{label}</p>
        {source && <span className="text-[8px] text-text-muted/40 ml-1 flex-shrink-0">{source}</span>}
      </div>
      <p className="font-data text-lg font-semibold text-text-primary leading-none mb-1.5">{value}</p>
      {bothHaveData && direction !== 'neutral' ? (
        <span className={`text-[11px] flex items-center gap-0.5 font-medium ${
          isPositive ? 'text-green-400' : isNegative ? 'text-red-400' : 'text-text-muted'
        }`}>
          {direction === 'up' ? '\u2191' : '\u2193'} {Math.abs(pct).toFixed(1)}% vs anterior
        </span>
      ) : (
        <span className="text-[11px] text-text-muted/40">{'\u2014'}</span>
      )}
      {hasPace && (
        <div className="border-t border-border/40 mt-2 pt-1.5">
          <p className="text-[9px] text-text-muted/60 mb-0.5">{goalLabel}</p>
          <p className={`text-[10px] font-medium ${pace.color}`}>
            {pace.emoji} {pace.label}
          </p>
        </div>
      )}
    </div>
  )
}

// ── GaugeCard ──

export function GaugeCard({
  label, current, target, totalCurrent, totalTarget, projected, unit, invertProjection,
}: {
  label: string; current: number; target: number
  totalCurrent: number; totalTarget: number; projected: number; unit: string
  invertProjection?: boolean
}) {
  const pct = target > 0 ? Math.min(current / target, 1.5) : 0
  const totalPct = totalTarget > 0 ? Math.min(totalCurrent / totalTarget, 1) : 0

  const r = 55
  const circumference = Math.PI * r
  const offset = circumference * (1 - Math.min(pct, 1))
  const gaugeColor = pct >= 1 ? '#22c55e' : pct >= 0.7 ? '#ECA206' : '#ef4444'

  const projectionOnTrack = invertProjection
    ? projected <= totalTarget * 1.05
    : projected >= totalTarget
  const projectionDiff = Math.abs(projected - totalTarget)

  return (
    <div className="bg-bg-card border border-border-gold rounded-xl p-5 card-premium">
      <p className="text-text-muted text-xs font-medium tracking-wide uppercase mb-3 text-center">{label}</p>

      <div className="flex justify-center mb-3">
        <svg viewBox="0 0 130 75" className="w-full max-w-[180px]">
          <path d="M 10 65 A 55 55 0 0 1 120 65" fill="none" stroke="rgba(42,82,51,0.3)" strokeWidth="10" strokeLinecap="round" />
          <path d="M 10 65 A 55 55 0 0 1 120 65" fill="none" stroke={gaugeColor} strokeWidth="10" strokeLinecap="round"
            strokeDasharray={circumference} strokeDashoffset={offset} className="transition-all duration-700 ease-out" />
          <text x="65" y="50" textAnchor="middle" fill="white" fontSize="18" fontWeight="600" className="font-data">
            {(Math.min(pct, 1.5) * 100).toFixed(0)}%
          </text>
          <text x="65" y="66" textAnchor="middle" fill="#5a6b5e" fontSize="8">
            {unit} {fmtCompact(current)}/dia vs {unit} {fmtCompact(target)}/dia
          </text>
        </svg>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between text-[11px]">
          <span className="text-text-muted">Acumulado</span>
          <span className="font-data text-text-secondary">{fmtCurrency(totalCurrent, 0)} / {fmtCurrency(totalTarget, 0)}</span>
        </div>
        <div className="h-1.5 bg-bg-base rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all duration-700 ease-out"
            style={{ width: `${Math.min(totalPct * 100, 100)}%`, backgroundColor: gaugeColor }} />
        </div>
        <div className="flex justify-between text-[11px]">
          <span className="text-text-muted">Projeção</span>
          <span className={`font-data font-medium ${projectionOnTrack ? 'text-green-400' : 'text-red-400'}`}>
            {fmtCurrency(projected, 0)}
            {projectionOnTrack
              ? ' \u2713'
              : ` (${invertProjection ? '+' : '-'}${fmtCurrency(projectionDiff, 0)})`
            }
          </span>
        </div>
      </div>
    </div>
  )
}

// ── MiniStat ──

export function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-text-muted text-[10px] font-medium tracking-wide uppercase mb-1">{label}</p>
      <p className="font-data text-sm font-semibold text-text-primary">{value}</p>
    </div>
  )
}

// ── Icons ──

export function TargetIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" />
    </svg>
  )
}

export function ProjectionIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" />
    </svg>
  )
}

export function SyncIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </svg>
  )
}

export function InsightIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18h6" /><path d="M10 22h4" />
      <path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" />
    </svg>
  )
}
