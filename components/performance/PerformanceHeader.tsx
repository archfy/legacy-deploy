'use client'
import { type Period, PERIODS_FULL as PERIODS } from '@/lib/performance/periods'

export function PerformanceHeader({ currentDay, daysInMonth, currentMonthLabel, prevMonthLabel, period, setPeriod, isStale, goals, ga4SyncLabel, hasGa4, onSyncClick, onGoalsClick, customFrom, customTo, setCustomFrom, setCustomTo, applyCustomRange }: {
  currentDay: number; daysInMonth: number; currentMonthLabel: string; prevMonthLabel: string
  period: Period; setPeriod: (p: Period) => void; isStale: boolean; goals: unknown; ga4SyncLabel: string | null; hasGa4: boolean
  onSyncClick: () => void; onGoalsClick: () => void
  customFrom: string; customTo: string; setCustomFrom: (v: string) => void; setCustomTo: (v: string) => void; applyCustomRange: () => void
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="px-3 py-1.5 bg-brand-gold/10 text-brand-gold text-xs font-semibold rounded-lg border border-brand-gold/20">MTD</span>
          <span className="text-text-secondary text-sm">Dia {currentDay} de {daysInMonth} — <span className="capitalize">{currentMonthLabel}</span></span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-text-muted text-xs">vs <span className="capitalize">{prevMonthLabel}</span> (mesmos {currentDay} dias)</span>
          <button onClick={onSyncClick} className="px-3 py-1.5 text-xs font-medium rounded-lg bg-bg-card border border-border text-text-secondary hover:bg-bg-hover hover:text-text-primary transition-colors cursor-pointer">Sincronizar</button>
          <button onClick={onGoalsClick} className="px-3 py-1.5 text-xs font-medium rounded-lg bg-bg-card border border-border text-text-secondary hover:bg-bg-hover hover:text-text-primary transition-colors cursor-pointer">Metas</button>
        </div>
      </div>
      {isStale && <div className="px-3 py-2 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs flex items-center justify-between"><span>Dados podem estar desatualizados.</span><button onClick={onSyncClick} className="underline hover:no-underline cursor-pointer">Sincronizar agora</button></div>}
      {!goals && <div className="px-4 py-3 rounded-lg bg-brand-gold/5 border border-brand-gold/20 text-brand-gold text-xs flex items-center justify-between"><span>Defina suas metas mensais para ver insights, pace diário e projeções.</span><button onClick={onGoalsClick} className="underline hover:no-underline font-medium cursor-pointer flex-shrink-0 ml-2">Definir metas</button></div>}
      <div className="flex flex-wrap gap-2">
        <span className="px-2 py-1 rounded-md bg-bg-card border border-border text-[10px] text-text-muted font-medium">Vendas: Yampi</span>
        <span className="px-2 py-1 rounded-md bg-bg-card border border-border text-[10px] text-text-muted font-medium">Ads: Meta + Google</span>
        <span className={`px-2 py-1 rounded-md bg-bg-card border text-[10px] font-medium ${hasGa4 ? 'border-orange-500/30 text-orange-400' : 'border-border text-text-muted'}`}>Sessões: {hasGa4 ? 'GA4' : 'Shopify'}</span>
        {ga4SyncLabel && <span className="px-2 py-1 rounded-md bg-bg-card border border-green-500/20 text-[10px] text-green-400/70 font-medium">{ga4SyncLabel}</span>}
      </div>
      <div className="flex flex-wrap gap-1.5 md:gap-2">
        {PERIODS.map(p => <button key={p.key} onClick={() => setPeriod(p.key)} className={`px-2 py-1 md:px-3 md:py-1.5 text-xs md:text-sm rounded-lg font-medium transition-all cursor-pointer ${period === p.key ? 'bg-brand-gold text-bg-base shadow-sm' : 'bg-bg-card border border-border text-text-secondary hover:bg-bg-hover hover:text-text-primary'}`}>{p.label}</button>)}
      </div>
      {period === 'custom' && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-text-muted text-xs md:text-sm">De:</span>
          <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} className="bg-bg-card border border-border rounded-lg px-2 py-1 md:px-3 md:py-1.5 text-xs md:text-sm text-text-primary flex-1 min-w-[130px]" />
          <span className="text-text-muted text-xs md:text-sm">Até:</span>
          <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} className="bg-bg-card border border-border rounded-lg px-2 py-1 md:px-3 md:py-1.5 text-xs md:text-sm text-text-primary flex-1 min-w-[130px]" />
          <button onClick={applyCustomRange} disabled={!customFrom || !customTo} className="w-full sm:w-auto px-4 py-1.5 text-sm rounded-lg font-medium bg-brand-gold text-bg-base hover:opacity-90 transition-opacity disabled:opacity-40 cursor-pointer">Buscar</button>
        </div>
      )}
    </>
  )
}
