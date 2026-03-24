'use client'
import { useState } from 'react'
import type { TierStats } from '@/lib/influencers/tiers'
import { fmtCurrency as fmtBRL } from '@/lib/performance/format'
import { InfluencerKpiCard as KpiCard } from '@/app/(student)/metricas/InfluencerComponents'
import { InfluencerRow } from './InfluencerRow'
import { InfluencerSequencePopover } from './InfluencerSequencePopover'

type Inf = { id: string; name: string; coupon_code: string; total_orders: number; total_revenue: number; roas: number | null; is_active: boolean; sequences: { sequence_number: number; status: string; scheduled_date?: string; content_type?: string; description?: string; cost?: number }[]; tier: string; total_sequences?: number }

export function InfluencersTierKpis({ stats, active, view }: { stats: TierStats; active: number; view: string }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
      <KpiCard label={`Total ${view}`} value={String(stats.count)} />
      <KpiCard label="Ativas" value={String(active)} color="green" />
      <KpiCard label="Receita Total" value={fmtBRL(stats.revenue)} color="gold" />
      <KpiCard label="Custo Total" value={fmtBRL(stats.cost)} color="red" />
      <KpiCard label="ROAS Medio" value={stats.avgRoas !== null ? `${stats.avgRoas.toFixed(1)}x` : '--'} roasValue={stats.avgRoas} />
    </div>
  )
}

export function InfluencersTierTable({ data, yampiConnected, onEdit, onRenewal, onToggle, ga4Data }: {
  data: Inf[]; yampiConnected: boolean
  onEdit: (inf: Inf) => void; onRenewal: (inf: Inf) => void; onToggle: (inf: Inf) => void
  ga4Data: Map<string, { sessions: number; conversions: number; conversion_rate: number }>
}) {
  const [seqPopoverId, setSeqPopoverId] = useState<string | null>(null)
  const showGa4 = ga4Data.size > 0

  if (data.length === 0) return <div className="bg-bg-card border border-border rounded-xl p-8 text-center"><p className="text-text-muted text-sm">Nenhuma influenciadora cadastrada.</p></div>
  return (
    <div className="bg-bg-card border border-border rounded-xl p-4">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border text-left" style={{ color: '#C9971A' }}>
            <th className="pb-2 pr-2 text-xs font-medium">Nome</th>
            <th className="pb-2 pr-2 text-xs font-medium">Cupom</th>
            <th className="pb-2 pr-2 text-xs font-medium text-right">Pedidos</th>
            <th className="pb-2 pr-2 text-xs font-medium text-right">Receita</th>
            <th className="pb-2 pr-2 text-xs font-medium text-right">ROAS</th>
            <th className="pb-2 pr-2 text-xs font-medium text-center">Seq</th>
            {showGa4 && <th className="pb-2 pr-2 text-xs font-medium text-right">GA4</th>}
            <th className="pb-2 pr-2 text-xs font-medium text-center hidden sm:table-cell">Status</th>
            <th className="pb-2 text-xs font-medium text-right">Ações</th>
          </tr></thead>
          <tbody>{data.map(inf => (
            <InfluencerRow
              key={inf.id}
              inf={inf}
              yampiConnected={yampiConnected}
              showTier={false}
              showGa4Column={showGa4}
              ga4={ga4Data.get(inf.id) ?? null}
              onEdit={() => onEdit(inf)}
              onRenewal={() => onRenewal(inf)}
              onToggle={() => onToggle(inf)}
              onSeqClick={() => setSeqPopoverId(seqPopoverId === inf.id ? null : inf.id)}
            />
          ))}</tbody>
        </table>
      </div>
      {/* Sequence Popover overlay */}
      {seqPopoverId && (() => {
        const inf = data.find(d => d.id === seqPopoverId)
        if (!inf) return null
        return (
          <div className="relative">
            <InfluencerSequencePopover
              sequences={inf.sequences}
              total={inf.total_sequences ?? inf.sequences.length}
              onClose={() => setSeqPopoverId(null)}
            />
          </div>
        )
      })()}
    </div>
  )
}
