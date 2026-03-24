import type { FormState } from '@/app/(student)/metricas/influencers-utils'
import { buildUtmFullUrl } from '@/lib/influencers/formats'

export function InfluencerTrackingStep({ form, setForm }: { form: FormState; setForm: (f: FormState) => void }) {
  const previewUrl = buildUtmFullUrl(form.utmUrl, form.utmSource, form.utmMedium, form.utmCampaign)
  return (
    <div className="space-y-3">
      <div><label className="text-text-secondary text-xs font-medium mb-1 block">URL Base</label><input value={form.utmUrl} onChange={e => setForm({ ...form, utmUrl: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" placeholder="https://loja.com" /></div>
      <div><label className="text-text-secondary text-xs font-medium mb-1 block">UTM Source</label><input value={form.utmSource} onChange={e => setForm({ ...form, utmSource: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" placeholder="inf_maria" /></div>
      <div><label className="text-text-secondary text-xs font-medium mb-1 block">UTM Medium</label><input value={form.utmMedium} onChange={e => setForm({ ...form, utmMedium: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" placeholder="influencer" /></div>
      <div><label className="text-text-secondary text-xs font-medium mb-1 block">UTM Campaign</label><input value={form.utmCampaign} onChange={e => setForm({ ...form, utmCampaign: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" placeholder="lancamento_marco" /></div>
      {previewUrl && <div className="p-2 bg-bg-base border border-border rounded-lg"><p className="text-[10px] text-text-muted mb-0.5">Preview:</p><p className="text-xs text-brand-gold break-all">{previewUrl}</p></div>}
      <div><label className="text-text-secondary text-xs font-medium mb-1 block">Notas</label><textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary" rows={2} /></div>
    </div>
  )
}
