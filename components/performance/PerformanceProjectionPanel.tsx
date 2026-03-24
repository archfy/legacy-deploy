import { fmtCurrency, fmtNumber } from '@/lib/performance/format'

function MiniStat({ label, value }: { label: string; value: string }) {
  return <div><p className="text-text-muted text-[10px] font-medium tracking-wide uppercase mb-1">{label}</p><p className="font-data text-sm font-semibold text-text-primary">{value}</p></div>
}

export function PerformanceProjectionPanel({ projectedRevenue, projectedInvestment, projectedRoas, projectedOrders }: {
  projectedRevenue: number; projectedInvestment: number; projectedRoas: string; projectedOrders: number
}) {
  return (
    <div className="bg-bg-card border border-border-gold rounded-xl p-5 card-premium">
      <h3 className="font-sans text-text-primary font-semibold text-sm mb-4 flex items-center gap-2">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></svg>
        Projeção para fim do mês
      </h3>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <MiniStat label="Receita Projetada" value={fmtCurrency(projectedRevenue, 0)} />
        <MiniStat label="Investimento Projetado" value={fmtCurrency(projectedInvestment, 0)} />
        <MiniStat label="ROAS Projetado" value={projectedRoas} />
        <MiniStat label="Pedidos Projetados" value={fmtNumber(projectedOrders)} />
      </div>
    </div>
  )
}
