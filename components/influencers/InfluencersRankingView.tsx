import { fmtCurrency as fmtBRL, fmtNumber as fmtNum } from '@/lib/performance/format'
import { PodiumCard, TierBadge } from '@/app/(student)/metricas/InfluencerComponents'

type RankedInf = { id: string; name: string; tier: string; coupon_code: string; total_orders: number; total_revenue: number; total_cost: number; roas: number | null; prev_revenue?: number }

export function InfluencersRankingView({ ranked, yampiConnected }: { ranked: RankedInf[]; yampiConnected: boolean }) {
  if (ranked.length === 0) return <div className="bg-bg-card border border-border rounded-xl p-8 text-center"><p className="text-text-muted text-sm">Nenhuma influenciadora ativa com dados.</p></div>
  return (
    <>
      <div className="flex items-end justify-center gap-4 md:gap-8 pt-4 pb-2">
        {ranked.length > 1 && <PodiumCard rank={2} inf={ranked[1]} h="h-24" />}
        <PodiumCard rank={1} inf={ranked[0]} h="h-32" />
        {ranked.length > 2 && <PodiumCard rank={3} inf={ranked[2]} h="h-16" />}
      </div>
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border text-left" style={{ color: '#C9971A' }}>
              <th className="pb-2 pr-2 w-8 text-xs font-medium">#</th>
              <th className="pb-2 pr-2 text-xs font-medium">Nome</th>
              <th className="pb-2 pr-2 text-xs font-medium">Tier</th>
              <th className="pb-2 pr-2 text-xs font-medium">Cupom</th>
              <th className="pb-2 pr-2 text-xs font-medium text-right">Pedidos</th>
              <th className="pb-2 pr-2 text-xs font-medium text-right">Receita</th>
              <th className="pb-2 pr-2 text-xs font-medium text-right">Investimento</th>
              <th className="pb-2 pr-2 text-xs font-medium text-right">ROAS</th>
              <th className="pb-2 text-xs font-medium text-right">Tendência</th>
            </tr></thead>
            <tbody>{ranked.map((inf, i) => {
              const trend = inf.prev_revenue !== undefined && inf.prev_revenue > 0 ? ((inf.total_revenue - inf.prev_revenue) / inf.prev_revenue * 100) : null
              return (
                <tr key={inf.id} className="border-b border-border/50 last:border-0 hover:bg-bg-hover/50 transition-colors">
                  <td className="py-2.5 pr-2 text-text-muted">{i + 1}</td>
                  <td className="py-2.5 pr-2 text-text-primary font-medium">{inf.name}</td>
                  <td className="py-2.5 pr-2"><TierBadge tier={inf.tier} /></td>
                  <td className="py-2.5 pr-2"><span className="px-2 py-0.5 rounded bg-bg-surface text-text-secondary text-xs font-mono border border-border">{inf.coupon_code}</span></td>
                  <td className="py-2.5 pr-2 text-right text-text-secondary">{yampiConnected ? fmtNum(inf.total_orders) : '\u2014'}</td>
                  <td className="py-2.5 pr-2 text-right font-medium text-emerald-400">{yampiConnected ? fmtBRL(inf.total_revenue) : '\u2014'}</td>
                  <td className="py-2.5 pr-2 text-right text-red-400">{inf.total_cost > 0 ? fmtBRL(inf.total_cost) : '--'}</td>
                  <td className="py-2.5 pr-2 text-right">{!yampiConnected ? '\u2014' : inf.roas !== null ? <span className={`font-medium ${inf.roas >= 3 ? 'text-emerald-400' : inf.roas >= 1 ? 'text-yellow-400' : 'text-red-400'}`}>{inf.roas.toFixed(1)}x</span> : '--'}</td>
                  <td className="py-2.5 text-right">{trend !== null ? <span className={`text-xs font-medium ${trend >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{trend >= 0 ? '\u2191' : '\u2193'} {Math.abs(trend).toFixed(0)}%</span> : <span className="text-text-muted text-xs">--</span>}</td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      </div>
    </>
  )
}
