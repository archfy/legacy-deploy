// ============================================================
// Influencers Tab — reusable UI sub-components
// Extracted from InfluencersTab.tsx (GAP-14)
// ============================================================

import type { Sequence } from './influencers-utils'
import { fmtDateBR } from './influencers-utils'

type Performance = { name: string; roas: number | null; tier: string }
type Tier = string

export function SeqPopover({ sequences, total, onClose }: { sequences: Sequence[]; total: number; onClose: () => void }) {
  return (
    <div className="absolute z-20 top-full mt-1 left-1/2 -translate-x-1/2 bg-bg-card border border-border rounded-lg shadow-xl p-3 min-w-[200px]" onClick={e => e.stopPropagation()}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] text-text-muted uppercase font-semibold">Sequencias</p>
        <button onClick={onClose} className="text-text-muted hover:text-text-primary cursor-pointer">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
      {Array.from({ length: total }, (_, i) => {
        const seq = sequences.find(s => s.sequence_number === i + 1)
        const statusColor = seq?.status === 'published' ? 'text-emerald-400' : seq?.status === 'delayed' ? 'text-red-400' : 'text-yellow-400'
        const statusLabel = seq?.status === 'published' ? 'Publicado' : seq?.status === 'delayed' ? 'Atrasado' : 'Pendente'
        return (
          <div key={i} className="flex items-center justify-between text-[10px] py-1 border-b border-border/30 last:border-0">
            <span className="text-text-secondary">#{i + 1} {seq?.content_type || ''}</span>
            <div className="flex items-center gap-2">
              <span className="text-text-muted">{seq?.scheduled_date ? fmtDateBR(seq.scheduled_date) : '--'}</span>
              <span className={statusColor}>{seq ? statusLabel : '--'}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function PodiumCard({ rank, inf, h }: { rank: number; inf: Performance; h: string }) {
  const color = rank === 1 ? '#ECA206' : rank === 2 ? '#9CA3AF' : '#B45309'
  return (
    <div className="flex flex-col items-center w-24 md:w-32">
      <div className="w-10 h-10 rounded-full bg-bg-surface border-2 flex items-center justify-center mb-1" style={{ borderColor: color }}>
        <span className="text-sm font-bold" style={{ color }}>{inf.name[0]?.toUpperCase()}</span>
      </div>
      <p className="text-xs text-text-primary font-medium text-center truncate w-full">{inf.name}</p>
      <p className="text-[10px] text-text-muted">{inf.roas !== null ? `${inf.roas.toFixed(1)}x ROAS` : '--'}</p>
      <TierBadge tier={inf.tier} />
      <div className={`w-full ${h} rounded-t-lg mt-1 flex items-end justify-center pb-2`}
        style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
        <span className="text-lg font-bold" style={{ color }}>#{rank}</span>
      </div>
    </div>
  )
}

export function TierBadge({ tier }: { tier: Tier }) {
  return (
    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase shrink-0"
      style={tier === 'macro' ? { background: '#7C3AED20', color: '#A78BFA' } : { background: '#2563EB20', color: '#60A5FA' }}>
      {tier}
    </span>
  )
}

export function SeqDots({ sequences, total }: { sequences: Sequence[]; total: number }) {
  const dots = Array.from({ length: total }, (_, i) => {
    const seq = sequences.find(s => s.sequence_number === i + 1)
    if (!seq) return 'bg-bg-surface'
    return seq.status === 'published' ? 'bg-emerald-400' : seq.status === 'delayed' ? 'bg-red-400' : 'bg-yellow-400'
  })
  return (
    <div className="flex gap-1">
      {dots.map((cls, i) => <span key={i} className={`w-2 h-2 rounded-full ${cls}`} />)}
    </div>
  )
}

export function InfluencerKpiCard({ label, value, color, roasValue }: { label: string; value: string; color?: 'gold' | 'red' | 'green'; roasValue?: number | null }) {
  let textCls = 'text-text-primary'
  if (color === 'gold') textCls = 'text-brand-gold'
  else if (color === 'red') textCls = 'text-red-400'
  else if (color === 'green') textCls = 'text-emerald-400'
  else if (roasValue !== undefined && roasValue !== null) {
    textCls = roasValue >= 3 ? 'text-emerald-400' : roasValue >= 1 ? 'text-yellow-400' : 'text-red-400'
  }
  return (
    <div className="kpi-card">
      <p className="text-text-muted text-xs font-medium tracking-wide uppercase mb-2">{label}</p>
      <p className={`font-data text-lg font-semibold leading-none ${textCls}`}>{value}</p>
    </div>
  )
}

export function Field({ label, children, compact }: { label: string; children: React.ReactNode; compact?: boolean }) {
  return (
    <div>
      <label className={`text-text-muted mb-1 block ${compact ? 'text-[10px]' : 'text-xs'}`}>{label}</label>
      {children}
    </div>
  )
}
