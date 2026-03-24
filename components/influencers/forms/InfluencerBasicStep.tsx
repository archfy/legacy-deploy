import { NICHES } from '@/lib/influencers/tiers'
import type { FormState } from '@/app/(student)/metricas/influencers-utils'

export function InfluencerBasicStep({ form, setForm }: { form: FormState; setForm: (f: FormState) => void }) {
  return (
    <div className="space-y-3">
      <div><label className="text-text-secondary text-xs font-medium mb-1 block">Nome *</label><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" placeholder="Nome da influenciadora" /></div>
      <div><label className="text-text-secondary text-xs font-medium mb-1 block">Instagram</label><input value={form.instagram} onChange={e => setForm({ ...form, instagram: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" placeholder="@perfil" /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="text-text-secondary text-xs font-medium mb-1 block">Tier</label><select value={form.tier} onChange={e => setForm({ ...form, tier: e.target.value as 'macro' | 'micro' })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary"><option value="micro">Micro</option><option value="macro">Macro</option></select></div>
        <div><label className="text-text-secondary text-xs font-medium mb-1 block">Nicho</label><select value={form.niche} onChange={e => setForm({ ...form, niche: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary"><option value="">Selecione</option>{NICHES.map(n => <option key={n} value={n}>{n}</option>)}</select></div>
      </div>
      <div><label className="text-text-secondary text-xs font-medium mb-1 block">Seguidores</label><input value={form.followers} onChange={e => setForm({ ...form, followers: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" placeholder="10000" /></div>
    </div>
  )
}
