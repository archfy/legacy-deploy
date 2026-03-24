import { fmtCurrency, fmtNumber } from '@/lib/performance/format'
import { logInfluencer } from '@/lib/influencers/observability'

export function InfluencerCouponPreview({ couponCode, preview, loading, onPreview }: {
  couponCode: string; preview: { orders: number; revenue: number } | null; loading: boolean
  onPreview: (code: string) => void
}) {
  function handlePreview() {
    logInfluencer('influencer_coupon_preview_opened', { data: { coupon_code: couponCode } })
    onPreview(couponCode)
  }

  return (
    <div className="bg-bg-base border border-border rounded-lg p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-text-secondary text-xs font-medium">Preview: {couponCode || '—'}</span>
        <button onClick={handlePreview} disabled={!couponCode || loading} className="text-xs text-brand-gold hover:underline cursor-pointer disabled:opacity-40">{loading ? 'Buscando...' : 'Buscar'}</button>
      </div>
      {preview && (
        <div className="flex gap-4 text-xs">
          <div><span className="text-text-muted">Pedidos: </span><span className="text-text-primary font-data">{fmtNumber(preview.orders)}</span></div>
          <div><span className="text-text-muted">Receita: </span><span className="text-emerald-400 font-data">{fmtCurrency(preview.revenue)}</span></div>
        </div>
      )}
    </div>
  )
}
