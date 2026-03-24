import type { FormState } from '@/app/(student)/metricas/influencers-utils'
import { fmtCurrency } from '@/lib/performance/format'

export function InfluencerReviewStep({ form, seqTotal, feeTotal, costMatch }: { form: FormState; seqTotal: number; feeTotal: number; costMatch: boolean }) {
  return (
    <div className="space-y-3">
      <div className="bg-bg-base border border-border rounded-lg p-3 space-y-1.5 text-xs">
        <div className="flex justify-between"><span className="text-text-muted">Nome</span><span className="text-text-primary font-medium">{form.name || '—'}</span></div>
        <div className="flex justify-between"><span className="text-text-muted">Instagram</span><span className="text-text-primary">{form.instagram || '—'}</span></div>
        <div className="flex justify-between"><span className="text-text-muted">Tier</span><span className="text-text-primary capitalize">{form.tier}</span></div>
        <div className="flex justify-between"><span className="text-text-muted">Cupom</span><span className="text-text-primary font-mono">{form.coupon || '—'}</span></div>
        <div className="flex justify-between"><span className="text-text-muted">Fee</span><span className="text-text-primary">{form.feeType} — {fmtCurrency(feeTotal)}</span></div>
        <div className="flex justify-between"><span className="text-text-muted">Sequences</span><span className="text-text-primary">{form.sequences.filter(s => s.scheduled_date).length} seq — {fmtCurrency(seqTotal)}</span></div>
        {!costMatch && feeTotal > 0 && <div className="text-yellow-400 text-[10px]">Custo das sequences ({fmtCurrency(seqTotal)}) ≠ fee mensal ({fmtCurrency(feeTotal)})</div>}
      </div>
    </div>
  )
}
