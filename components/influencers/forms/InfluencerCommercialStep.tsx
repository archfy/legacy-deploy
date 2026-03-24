import { FEE_TYPES } from '@/lib/influencers/tiers'
import type { FormState, FeeType } from '@/app/(student)/metricas/influencers-utils'

export function InfluencerCommercialStep({ form, setForm, showFixedFee, showCommission }: { form: FormState; setForm: (f: FormState) => void; showFixedFee: boolean; showCommission: boolean }) {
  return (
    <div className="space-y-3">
      <div><label className="text-text-secondary text-xs font-medium mb-1 block">Cupom *</label><input value={form.coupon} onChange={e => setForm({ ...form, coupon: e.target.value.toUpperCase() })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary font-mono" placeholder="CUPOM10" /></div>
      <div><label className="text-text-secondary text-xs font-medium mb-1 block">Tipo de Fee</label><select value={form.feeType} onChange={e => setForm({ ...form, feeType: e.target.value as FeeType })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary">{FEE_TYPES.map(ft => <option key={ft.key} value={ft.key}>{ft.label}</option>)}</select></div>
      {showFixedFee && <div><label className="text-text-secondary text-xs font-medium mb-1 block">Fee Mensal (R$)</label><input value={form.monthlyFee} onChange={e => setForm({ ...form, monthlyFee: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" placeholder="500,00" /></div>}
      {showCommission && <div><label className="text-text-secondary text-xs font-medium mb-1 block">Comissão (%)</label><input value={form.commission} onChange={e => setForm({ ...form, commission: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" placeholder="10" /></div>}
      <div className="grid grid-cols-2 gap-3">
        <div><label className="text-text-secondary text-xs font-medium mb-1 block">Início</label><input type="date" value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" /></div>
        <div><label className="text-text-secondary text-xs font-medium mb-1 block">Fim</label><input type="date" value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" /></div>
      </div>
    </div>
  )
}
