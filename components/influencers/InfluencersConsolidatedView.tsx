import type { TierStats } from '@/lib/influencers/tiers'
import { fmtCurrency as fmtBRL } from '@/lib/performance/format'
import { InfluencerKpiCard as KpiCard } from '@/app/(student)/metricas/InfluencerComponents'

export function InfluencersConsolidatedKpis({ macroStats, microStats, loading }: { macroStats: TierStats; microStats: TierStats; loading: boolean }) {
  if (loading) {
    return <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[1,2,3,4].map(i => <div key={i} className="kpi-card animate-pulse"><div className="h-3 w-16 bg-bg-hover rounded mb-2" /><div className="h-5 w-20 bg-bg-hover rounded" /></div>)}</div>
  }
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Total Macro" value={String(macroStats.count)} />
        <KpiCard label="Receita Macro" value={fmtBRL(macroStats.revenue)} color="gold" />
        <KpiCard label="Total Micro" value={String(microStats.count)} />
        <KpiCard label="Receita Micro" value={fmtBRL(microStats.revenue)} color="gold" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[{ label: 'Macro', val: macroStats.avgRoas, color: '#7C3AED' }, { label: 'Micro', val: microStats.avgRoas, color: '#2563EB' }].map(item => (
          <div key={item.label} className="bg-bg-card border border-border rounded-xl p-4 flex items-center justify-between">
            <span className="text-text-secondary text-sm">{item.label} ROAS Médio</span>
            <span className="font-data text-lg font-semibold" style={{ color: item.color }}>{item.val !== null ? `${item.val.toFixed(1)}x` : '--'}</span>
          </div>
        ))}
      </div>
    </>
  )
}
