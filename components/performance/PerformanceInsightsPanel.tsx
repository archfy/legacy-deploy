'use client'
import type { Insight } from '@/lib/performance/insights'
import { logPerformance } from '@/lib/performance/observability'

export function PerformanceInsightsPanel({ insights, show, onToggle }: { insights: Insight[]; show: boolean; onToggle: () => void }) {
  if (insights.length === 0) return null
  function handleToggle() {
    if (!show) logPerformance('performance_insight_clicked', {})
    onToggle()
  }
  return (
    <div className="bg-bg-card border border-border rounded-xl overflow-hidden">
      <button onClick={handleToggle} className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-bg-hover/50 transition-colors cursor-pointer">
        <span className="text-text-primary font-semibold text-sm flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18h6" /><path d="M10 22h4" /><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" /></svg>
          Insights <span className="px-1.5 py-0.5 rounded-full bg-brand-gold/15 text-brand-gold text-[10px] font-bold">{insights.length}</span>
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`text-text-muted transition-transform duration-200 ${show ? 'rotate-180' : ''}`}><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      {show && (
        <div className="px-5 pb-5 space-y-3">
          {insights.map((ins, idx) => (
            <div key={idx} className={`p-4 rounded-lg border ${ins.type === 'success' ? 'bg-green-500/5 border-green-500/20' : 'bg-yellow-500/5 border-yellow-500/20'}`}>
              <p className="font-semibold text-sm text-text-primary mb-1">{ins.title}</p>
              <p className="text-text-secondary text-xs mb-2">{ins.body}</p>
              {ins.bullets.length > 0 && <ul className="space-y-1">{ins.bullets.map((b, bi) => <li key={bi} className="text-text-muted text-xs flex items-start gap-1.5"><span className="mt-1 w-1 h-1 rounded-full bg-text-muted/50 flex-shrink-0" />{b}</li>)}</ul>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
