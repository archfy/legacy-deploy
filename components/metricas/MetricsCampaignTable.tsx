'use client'
import type { CampaignRow, CampSortKey } from '@/lib/performance/metrics'
import { enrichCampaign, getCampaignSortValue } from '@/lib/performance/metrics'
import { fmtCurrency, fmtNumber } from '@/lib/performance/format'

export function MetricsCampaignTable({ campaignData, isMeta, sortKey, sortAsc, onToggleSort }: {
  campaignData: CampaignRow[]; isMeta: boolean; sortKey: CampSortKey; sortAsc: boolean; onToggleSort: (k: CampSortKey) => void
}) {
  const enriched = campaignData.map(c => enrichCampaign(c, isMeta))
  const sorted = [...enriched].sort((a, b) => {
    const va = getCampaignSortValue(a, sortKey)
    const vb = getCampaignSortValue(b, sortKey)
    if (typeof va === 'string' && typeof vb === 'string') return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va)
    return sortAsc ? (va as number) - (vb as number) : (vb as number) - (va as number)
  })
  if (sorted.length === 0) return null
  const cols: { key: CampSortKey; label: string; right?: boolean }[] = [
    { key: 'name', label: 'Campanha' }, { key: 'spend', label: 'Gasto', right: true }, { key: 'revenue', label: 'Receita', right: true },
    { key: 'roas', label: 'ROAS', right: true }, { key: 'cpr', label: 'CPR', right: true }, { key: 'conversions', label: 'Conv.', right: true },
    { key: 'ctr', label: 'CTR', right: true }, { key: 'cpc', label: 'CPC', right: true },
  ]
  return (
    <div className="bg-bg-card border border-border-gold rounded-xl p-6 card-premium">
      <h3 className="font-sans text-text-primary font-semibold text-lg mb-5">Campanhas</h3>
      <div className="overflow-x-auto"><table className="table-premium min-w-[700px]">
        <thead><tr>{cols.map(c => (
          <th key={c.key} className={`cursor-pointer select-none ${c.right ? 'text-right' : ''}`} onClick={() => onToggleSort(c.key)}>
            {c.label} {sortKey === c.key ? (sortAsc ? '↑' : '↓') : ''}
          </th>
        ))}</tr></thead>
        <tbody>{sorted.map((r, i) => (
          <tr key={i}>
            <td className="text-text-primary font-medium max-w-[200px] truncate">{r.name}</td>
            <td className="text-right font-data">{fmtCurrency(r.spend)}</td>
            <td className="text-right font-data text-green-400">{fmtCurrency(r.revenue)}</td>
            <td className="text-right font-data"><span className={r.roas >= 3 ? 'text-green-400' : r.roas >= 1.5 ? 'text-yellow-400' : 'text-red-400'}>{r.roas.toFixed(2)}x</span></td>
            <td className="text-right font-data">{fmtCurrency(r.cpr)}</td>
            <td className="text-right font-data">{fmtNumber(r.conversions)}</td>
            <td className="text-right font-data">{r.ctr.toFixed(2)}%</td>
            <td className="text-right font-data">{fmtCurrency(r.cpc)}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </div>
  )
}
