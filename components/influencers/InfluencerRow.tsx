import { fmtCurrency as fmtBRL, fmtNumber as fmtNum } from '@/lib/performance/format'
import { SeqDots, TierBadge } from '@/app/(student)/metricas/InfluencerComponents'

type Inf = { id: string; name: string; coupon_code: string; tier: string; total_orders: number; total_revenue: number; roas: number | null; is_active: boolean; sequences: { status: string }[] }

export function InfluencerRow({ inf, yampiConnected, ga4, showTier = true, showGa4Column, onEdit, onRenewal, onToggle, onSeqClick }: {
  inf: Inf; yampiConnected: boolean; showTier?: boolean
  ga4?: { sessions: number; conversions: number; conversion_rate: number } | null
  showGa4Column?: boolean
  onEdit: () => void; onRenewal: () => void; onToggle: () => void
  onSeqClick?: () => void
}) {
  return (
    <tr className="border-b border-border/50 last:border-0 hover:bg-bg-hover/50 transition-colors">
      <td className="py-2.5 pr-2 text-text-primary font-medium">{inf.name}</td>
      {showTier && <td className="py-2.5 pr-2"><TierBadge tier={inf.tier} /></td>}
      <td className="py-2.5 pr-2"><span className="px-2 py-0.5 rounded bg-bg-surface text-text-secondary text-xs font-mono border border-border">{inf.coupon_code}</span></td>
      <td className="py-2.5 pr-2 text-right text-text-secondary">{yampiConnected ? fmtNum(inf.total_orders) : '\u2014'}</td>
      <td className="py-2.5 pr-2 text-right font-medium text-emerald-400">{yampiConnected ? fmtBRL(inf.total_revenue) : '\u2014'}</td>
      <td className="py-2.5 pr-2 text-right">{!yampiConnected ? '\u2014' : inf.roas !== null ? <span className={`font-medium ${inf.roas >= 3 ? 'text-emerald-400' : inf.roas >= 1 ? 'text-yellow-400' : 'text-red-400'}`}>{inf.roas.toFixed(1)}x</span> : '--'}</td>
      <td className="py-2.5 pr-2 text-center relative">
        <button onClick={onSeqClick} className="cursor-pointer"><SeqDots sequences={inf.sequences as { sequence_number: number; status: string }[]} total={inf.sequences.length} /></button>
      </td>
      {showGa4Column && <td className="py-2.5 pr-2 text-right text-text-muted text-xs">{ga4 ? `${ga4.sessions}s / ${ga4.conversion_rate.toFixed(1)}%` : '--'}</td>}
      <td className="py-2.5 pr-2 text-center hidden sm:table-cell"><span className={`inline-block w-2 h-2 rounded-full ${inf.is_active ? 'bg-emerald-400' : 'bg-red-400'}`} /></td>
      <td className="py-2.5 text-right">
        <div className="flex items-center justify-end gap-1">
          <button onClick={onEdit} className="p-1.5 rounded-lg hover:bg-bg-surface text-text-muted hover:text-text-primary transition-colors cursor-pointer" title="Editar">✎</button>
          <button onClick={onRenewal} className="p-1.5 rounded-lg hover:bg-bg-surface text-text-muted hover:text-emerald-400 transition-colors cursor-pointer" title="Renovar">↻</button>
          <button onClick={onToggle} className={`p-1.5 rounded-lg hover:bg-bg-surface transition-colors cursor-pointer ${inf.is_active ? 'text-text-muted hover:text-red-400' : 'text-red-400 hover:text-emerald-400'}`}>{inf.is_active ? '⏸' : '▶'}</button>
        </div>
      </td>
    </tr>
  )
}
