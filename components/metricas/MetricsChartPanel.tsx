'use client'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

type ChartTooltipProps = { active?: boolean; payload?: { stroke?: string; name?: string; value?: number | string }[]; label?: string }
function CustomTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="tooltip-glass" style={{ background: 'rgba(15,25,17,0.85)', backdropFilter: 'blur(12px)', border: '1px solid rgba(236,162,6,0.2)', borderRadius: 10, padding: '12px 16px', boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}>
      <p className="text-text-muted text-xs mb-2">{label}</p>
      {payload.map((entry, i) => <p key={i} className="font-data text-sm" style={{ color: entry.stroke }}>{entry.name}: R$ {Number(entry.value).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>)}
    </div>
  )
}

export function AdsChartPanel({ dailyData }: { dailyData: { date: string; spend: number; revenue: number }[] }) {
  if (dailyData.length === 0) return null
  return (
    <div className="bg-bg-card border border-border-gold rounded-xl p-6 card-premium">
      <h3 className="font-sans text-text-primary font-semibold text-lg mb-5">Investimento vs Receita por Dia</h3>
      <div className="h-48 md:h-72">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={dailyData}>
            <defs>
              <linearGradient id="gSpend" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} /><stop offset="95%" stopColor="#ef4444" stopOpacity={0} /></linearGradient>
              <linearGradient id="gRevenue" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22c55e" stopOpacity={0.2} /><stop offset="95%" stopColor="#22c55e" stopOpacity={0} /></linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(42,82,51,0.4)" />
            <XAxis dataKey="date" tick={{ fill: '#5a6b5e', fontSize: 11, fontFamily: 'var(--font-data)' }} axisLine={false} tickLine={false} tickFormatter={(v: string) => v.slice(5)} />
            <YAxis tick={{ fill: '#5a6b5e', fontSize: 11, fontFamily: 'var(--font-data)' }} axisLine={false} tickLine={false} width={65} tickFormatter={(v: number) => `R$${(v / 1000).toFixed(0)}k`} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="spend" stroke="#ef4444" fill="url(#gSpend)" strokeWidth={2} name="Investimento" />
            <Area type="monotone" dataKey="revenue" stroke="#22c55e" fill="url(#gRevenue)" strokeWidth={2} name="Receita" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export function YampiChartPanel({ yampiDaily }: { yampiDaily: { date: string; revenue: number }[] }) {
  if (yampiDaily.length === 0) return null
  return (
    <div className="bg-bg-card border border-border-gold rounded-xl p-6 card-premium">
      <h3 className="font-sans text-text-primary font-semibold text-lg mb-5">Receita por Dia</h3>
      <div className="h-48 md:h-72">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={yampiDaily}>
            <defs><linearGradient id="gYampiRevenue" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22c55e" stopOpacity={0.25} /><stop offset="95%" stopColor="#22c55e" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(42,82,51,0.4)" />
            <XAxis dataKey="date" tick={{ fill: '#5a6b5e', fontSize: 11, fontFamily: 'var(--font-data)' }} axisLine={false} tickLine={false} tickFormatter={(v: string) => v.slice(5)} />
            <YAxis tick={{ fill: '#5a6b5e', fontSize: 11, fontFamily: 'var(--font-data)' }} axisLine={false} tickLine={false} width={65} tickFormatter={(v: number) => `R$${(v / 1000).toFixed(0)}k`} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="revenue" stroke="#22c55e" fill="url(#gYampiRevenue)" strokeWidth={2} name="Receita" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
