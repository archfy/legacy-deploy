'use client'
import { useState } from 'react'
import { maskBRL, unmaskBRL, numberToBRL, maskPct, unmaskPct, numberToPct } from '@/lib/masks'
import type { Goals } from '@/lib/performance/goals'
import { logPerformance } from '@/lib/performance/observability'

export function GoalsModal({ currentGoals, planGoals, daysInMonth, currentDay, onSave, onClose }: {
  currentGoals: Goals; planGoals: Goals; daysInMonth: number; currentDay: number; onSave: (g: Goals) => void; onClose: () => void
}) {
  const [receita, setReceita] = useState(() => numberToBRL(currentGoals?.meta_receita ?? 0))
  const [investimento, setInvestimento] = useState(() => numberToBRL(currentGoals?.meta_investimento ?? 0))
  const [roas, setRoas] = useState(() => { const v = currentGoals?.meta_roas ?? 0; return v > 0 ? String(v).replace('.', ',') : '' })
  const [ticket, setTicket] = useState(() => numberToBRL(currentGoals?.meta_ticket ?? 0))
  const [conversao, setConversao] = useState(() => numberToPct(currentGoals?.meta_conversao ?? 0))
  const [cps, setCps] = useState(() => numberToBRL(currentGoals?.meta_cps ?? 0))
  const [, setImported] = useState(false)
  const hasPlan = planGoals && (planGoals.meta_receita > 0 || planGoals.meta_investimento > 0)

  function importFromPlan() {
    if (!planGoals) return
    if (planGoals.meta_receita > 0) setReceita(numberToBRL(planGoals.meta_receita))
    if (planGoals.meta_investimento > 0) setInvestimento(numberToBRL(planGoals.meta_investimento))
    if (planGoals.meta_roas > 0) setRoas(String(planGoals.meta_roas).replace('.', ','))
    if (planGoals.meta_ticket > 0) setTicket(numberToBRL(planGoals.meta_ticket))
    if (planGoals.meta_conversao > 0) setConversao(numberToPct(planGoals.meta_conversao))
    if (planGoals.meta_cps > 0) setCps(numberToBRL(planGoals.meta_cps))
    setImported(true)
  }

  function handleSave() {
    logPerformance('performance_goals_computed', {})
    onSave({ meta_receita: unmaskBRL(receita), meta_investimento: unmaskBRL(investimento), meta_roas: unmaskPct(roas), meta_ticket: unmaskBRL(ticket), meta_conversao: unmaskPct(conversao), meta_cps: unmaskBRL(cps), days_in_month: daysInMonth, current_day: currentDay })
  }

  type F = { label: string; value: string; onChange: (v: string) => void; placeholder: string; type: 'brl' | 'pct' | 'decimal' }
  const fields: F[] = [
    { label: 'Meta Receita', value: receita, onChange: v => setReceita(maskBRL(v)), placeholder: 'R$ 0,00', type: 'brl' },
    { label: 'Meta Investimento', value: investimento, onChange: v => setInvestimento(maskBRL(v)), placeholder: 'R$ 0,00', type: 'brl' },
    { label: 'Meta ROAS', value: roas, onChange: v => setRoas(maskPct(v)), placeholder: '0,00x', type: 'decimal' },
    { label: 'Meta Ticket Médio', value: ticket, onChange: v => setTicket(maskBRL(v)), placeholder: 'R$ 0,00', type: 'brl' },
    { label: 'Meta Taxa Conversão', value: conversao, onChange: v => setConversao(maskPct(v)), placeholder: '0,0%', type: 'pct' },
    { label: 'Meta CPS', value: cps, onChange: v => setCps(maskBRL(v)), placeholder: 'R$ 0,00', type: 'brl' },
  ]
  const suffixLabel = (t: F['type']) => t === 'brl' ? 'R$' : t === 'pct' ? '%' : 'x'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-bg-card border border-border-gold rounded-xl p-6 w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto">
        <h3 className="font-sans text-text-primary font-semibold text-lg mb-1">Definir Metas Mensais</h3>
        <p className="text-text-muted text-xs mb-4">As metas são salvas localmente no seu navegador, por mês.</p>
        {hasPlan && <button onClick={importFromPlan} className="w-full px-3 py-2.5 text-xs rounded-lg border border-brand-gold/30 text-brand-gold hover:bg-brand-gold/10 transition-colors mb-4 cursor-pointer flex items-center justify-center gap-2">Importar do Planejamento de Mídia</button>}
        <div className="space-y-3">
          {fields.map(f => (
            <div key={f.label}>
              <label className="flex items-center gap-2 text-text-secondary text-xs font-medium mb-1.5">{f.label} <span className="text-text-muted/50">({suffixLabel(f.type)})</span></label>
              <input type="text" inputMode="decimal" value={f.value} onChange={e => f.onChange(e.target.value)} placeholder={f.placeholder} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder-text-muted/50 focus:outline-none focus:border-brand-gold/50" />
            </div>
          ))}
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 px-4 py-2 text-sm rounded-lg border border-border text-text-secondary hover:bg-bg-hover transition-colors cursor-pointer">Cancelar</button>
          <button onClick={handleSave} className="flex-1 px-4 py-2 text-sm rounded-lg bg-brand-gold text-bg-base font-semibold hover:opacity-90 transition-opacity cursor-pointer">Salvar</button>
        </div>
      </div>
    </div>
  )
}
