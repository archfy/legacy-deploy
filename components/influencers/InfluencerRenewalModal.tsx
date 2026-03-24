'use client'
import type { FeeType, ContractMode } from '@/app/(student)/metricas/influencers-utils'
import { logInfluencer } from '@/lib/influencers/observability'

type RenewForm = { startDate: string; endDate: string; monthlyFee: string; commission: string; feeType: FeeType; contractMode: ContractMode; contractMonth: string; contractDuration: number }
type Target = { id: string; name: string; monthly_fee: number; commission_pct: number }

export function InfluencerRenewalModal({ target, form, setForm, saving, onClose, onSave }: {
  target: Target; form: RenewForm; setForm: (f: RenewForm) => void; saving: boolean; onClose: () => void; onSave: () => void
}) {
  function handleSave() { logInfluencer('influencer_renewal_updated', { data: { influencer_id: target.id } }); onSave() }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-bg-card border border-border-gold rounded-xl p-6 w-full max-w-md shadow-2xl">
        <h3 className="font-sans text-text-primary font-semibold text-lg mb-1">Renovar — {target.name}</h3>
        <p className="text-text-muted text-xs mb-4">Cria nova renovação e marca como atual.</p>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-text-secondary text-xs font-medium mb-1 block">Início *</label><input type="date" value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" /></div>
            <div><label className="text-text-secondary text-xs font-medium mb-1 block">Fim</label><input type="date" value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" /></div>
          </div>
          <div><label className="text-text-secondary text-xs font-medium mb-1 block">Fee Mensal (R$)</label><input value={form.monthlyFee} onChange={e => setForm({ ...form, monthlyFee: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" placeholder={String(target.monthly_fee)} /></div>
          <div><label className="text-text-secondary text-xs font-medium mb-1 block">Comissão (%)</label><input value={form.commission} onChange={e => setForm({ ...form, commission: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" placeholder={String(target.commission_pct)} /></div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 px-4 py-2 text-sm rounded-lg border border-border text-text-secondary hover:bg-bg-hover transition-colors cursor-pointer">Cancelar</button>
          <button onClick={handleSave} disabled={saving || !form.startDate} className="flex-1 px-4 py-2 text-sm rounded-lg bg-brand-gold text-bg-base font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-40">{saving ? 'Salvando...' : 'Renovar'}</button>
        </div>
      </div>
    </div>
  )
}
