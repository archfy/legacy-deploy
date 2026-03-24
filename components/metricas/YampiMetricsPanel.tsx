import { fmtCurrency, fmtNumber } from '@/lib/performance/format'

export function YampiTopProducts({ data }: { data: { name: string; quantity: number; revenue: number }[] }) {
  if (data.length === 0) return null
  return (
    <div className="bg-bg-card border border-border-gold rounded-xl p-6 card-premium">
      <h3 className="font-sans text-text-primary font-semibold text-lg mb-5">Top 5 Produtos</h3>
      <div className="overflow-x-auto"><table className="table-premium min-w-[500px]"><thead><tr><th>Produto</th><th className="text-right">Qtd Vendida</th><th className="text-right">Receita</th></tr></thead>
      <tbody>{data.map((p, i) => <tr key={i}><td className="text-text-primary font-medium max-w-[250px] truncate">{p.name}</td><td className="text-right font-data">{fmtNumber(p.quantity)}</td><td className="text-right font-data text-green-400">{fmtCurrency(p.revenue)}</td></tr>)}</tbody></table></div>
    </div>
  )
}

export function YampiByState({ data }: { data: { state: string; orders: number; revenue: number }[] }) {
  if (data.length === 0) return null
  return (
    <div className="bg-bg-card border border-border-gold rounded-xl p-6 card-premium">
      <h3 className="font-sans text-text-primary font-semibold text-lg mb-5">Por Estado</h3>
      <div className="overflow-x-auto"><table className="table-premium min-w-[500px]"><thead><tr><th>Estado</th><th className="text-right">Pedidos</th><th className="text-right">Receita</th></tr></thead>
      <tbody>{data.map((s, i) => <tr key={i}><td className="text-text-primary font-medium">{s.state}</td><td className="text-right font-data">{fmtNumber(s.orders)}</td><td className="text-right font-data text-green-400">{fmtCurrency(s.revenue)}</td></tr>)}</tbody></table></div>
    </div>
  )
}

export function YampiByPayment({ data }: { data: { method: string; orders: number; revenue: number; pct: number }[] }) {
  if (data.length === 0) return null
  return (
    <div className="bg-bg-card border border-border-gold rounded-xl p-6 card-premium">
      <h3 className="font-sans text-text-primary font-semibold text-lg mb-5">Forma de Pagamento</h3>
      <div className="overflow-x-auto"><table className="table-premium min-w-[500px]"><thead><tr><th>Método</th><th className="text-right">Pedidos</th><th className="text-right">% do Total</th><th className="text-right">Receita</th></tr></thead>
      <tbody>{data.map((p, i) => <tr key={i}><td className="text-text-primary font-medium">{p.method}</td><td className="text-right font-data">{fmtNumber(p.orders)}</td><td className="text-right font-data">{p.pct.toFixed(1)}%</td><td className="text-right font-data text-green-400">{fmtCurrency(p.revenue)}</td></tr>)}</tbody></table></div>
    </div>
  )
}
