'use client'
import type { Period } from '@/lib/performance/periods'
import type { ViewType } from '@/lib/influencers/formats'
import { VIEWS } from '@/lib/influencers/formats'

export function InfluencersToolbar({ view, changeView, period, setPeriod, PERIODS, customFrom, setCustomFrom, customTo, setCustomTo, applyCustomRange, onAdd, syncing, onSync, syncMsg, yampiConnected, yampiDismissed, setYampiDismissed }: {
  view: ViewType; changeView: (v: ViewType) => void
  period: Period; setPeriod: (p: Period) => void
  PERIODS: { key: Period; label: string }[]
  customFrom: string; customTo: string; setCustomFrom: (v: string) => void; setCustomTo: (v: string) => void; applyCustomRange: () => void
  onAdd: () => void; syncing: boolean; onSync: () => void; syncMsg: string | null
  yampiConnected: boolean; yampiDismissed: boolean; setYampiDismissed: (v: boolean) => void
}) {
  return (
    <>
      {!yampiConnected && !yampiDismissed && (
        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl px-4 py-3 flex items-center justify-between text-yellow-400 text-xs">
          <span>Yampi não conectada — dados de pedidos e receita não disponíveis.</span>
          <button onClick={() => setYampiDismissed(true)} className="text-text-muted hover:text-text-primary cursor-pointer">✕</button>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5 md:gap-2">
        {PERIODS.map(p => <button key={p.key} onClick={() => setPeriod(p.key)} className={`px-2 py-1 md:px-3 md:py-1.5 text-xs md:text-sm rounded-lg font-medium transition-all cursor-pointer ${period === p.key ? 'bg-brand-gold text-bg-base shadow-sm' : 'bg-bg-card border border-border text-text-secondary hover:bg-bg-hover hover:text-text-primary'}`}>{p.label}</button>)}
      </div>
      {period === 'custom' && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-text-muted text-xs">De:</span>
          <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} className="bg-bg-card border border-border rounded-lg px-2 py-1 text-xs text-text-primary flex-1 min-w-[130px]" />
          <span className="text-text-muted text-xs">Até:</span>
          <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} className="bg-bg-card border border-border rounded-lg px-2 py-1 text-xs text-text-primary flex-1 min-w-[130px]" />
          <button onClick={applyCustomRange} disabled={!customFrom || !customTo} className="px-4 py-1 text-xs rounded-lg bg-brand-gold text-bg-base hover:opacity-90 disabled:opacity-40 cursor-pointer">Buscar</button>
        </div>
      )}
      <div className="flex items-center gap-2 flex-wrap">
        {VIEWS.map(v => <button key={v.key} onClick={() => changeView(v.key)} className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-all cursor-pointer ${view === v.key ? 'bg-brand-gold text-bg-base' : 'bg-bg-card border border-border text-text-secondary hover:bg-bg-hover'}`}>{v.label}</button>)}
        <div className="flex-1" />
        {yampiConnected && <button onClick={onSync} disabled={syncing} className="px-3 py-1.5 text-xs rounded-lg bg-bg-card border border-border text-text-secondary hover:bg-bg-hover cursor-pointer disabled:opacity-50">{syncing ? 'Sincronizando...' : 'Sync Yampi'}</button>}
        {syncMsg && <span className="text-xs text-text-muted">{syncMsg}</span>}
        <button onClick={onAdd} className="px-3 py-1.5 text-xs rounded-lg bg-brand-gold text-bg-base font-semibold hover:opacity-90 cursor-pointer">+ Adicionar</button>
      </div>
    </>
  )
}
