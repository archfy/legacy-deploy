'use client'
import { type Period, PERIODS_FULL as PERIODS } from '@/lib/performance/periods'
import { SparklesIcon } from './MetricsTabs'

function LoadingSpinner() { return <svg className="w-4 h-4 animate-spin-slow" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10" cy="10" r="8" strokeOpacity="0.3" /><path d="M10 2a8 8 0 0 1 8 8" strokeLinecap="round" /></svg> }

export function MetricsHeader({ period, setPeriod, syncing, syncMsg, onSync, onReport, reportLoading, reportDisabled, customFrom, customTo, setCustomFrom, setCustomTo, applyCustomRange }: {
  period: Period; setPeriod: (p: Period) => void
  syncing: boolean; syncMsg: string; onSync: () => void
  onReport: () => void; reportLoading: boolean; reportDisabled: boolean
  customFrom: string; customTo: string; setCustomFrom: (v: string) => void; setCustomTo: (v: string) => void; applyCustomRange: () => void
}) {
  return (
    <>
      <div className="flex flex-wrap gap-1.5 md:gap-2">
        {PERIODS.map(p => (
          <button key={p.key} onClick={() => setPeriod(p.key)}
            className={`px-2 py-1 md:px-3 md:py-1.5 text-xs md:text-sm rounded-lg font-medium transition-all cursor-pointer ${period === p.key ? 'bg-brand-gold text-bg-base shadow-sm' : 'bg-bg-card border border-border text-text-secondary hover:bg-bg-hover hover:text-text-primary'}`}>{p.label}</button>
        ))}
      </div>
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        {syncMsg && <span className="text-xs text-text-muted">{syncMsg}</span>}
        <button onClick={onSync} disabled={syncing} className="w-full sm:w-auto px-3 py-1.5 text-sm rounded-lg font-medium bg-bg-card border border-border text-text-secondary hover:bg-bg-hover disabled:opacity-50 cursor-pointer transition-colors">{syncing ? 'Sincronizando...' : 'Sincronizar'}</button>
        <button onClick={onReport} disabled={reportLoading || reportDisabled} className={`w-full sm:w-auto btn-ai-report ${reportLoading ? 'loading' : ''}`}>{reportLoading ? <LoadingSpinner /> : <SparklesIcon />}{reportLoading ? 'Gerando...' : 'Gerar Relatório IA'}</button>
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
