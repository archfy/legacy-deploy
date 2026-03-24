import type { AdsTotals } from '@/lib/performance/metrics'
import { fmtCurrency, fmtNumber } from '@/lib/performance/format'

function KpiCard({ label, value, badge }: { label: string; value: string; badge?: 'green' | 'yellow' | 'red' }) {
  return (
    <div className="kpi-card">
      <p className="text-text-muted text-xs font-medium tracking-wide uppercase mb-2">{label}</p>
      <div className="flex items-end gap-2">
        <p className="font-data text-lg font-semibold text-text-primary leading-none">{value}</p>
        {badge && <span className={`status-dot ${badge === 'green' ? 'bg-green-400 shadow-[0_0_6px_rgba(34,197,94,0.5)]' : badge === 'yellow' ? 'bg-yellow-400 shadow-[0_0_6px_rgba(234,179,8,0.5)]' : 'bg-red-400 shadow-[0_0_6px_rgba(239,68,68,0.5)]'}`} />}
      </div>
    </div>
  )
}

export function AdsKpiGrid({ totals, isMeta }: { totals: AdsTotals; isMeta: boolean }) {
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <KpiCard label="Investimento" value={fmtCurrency(totals.spend, 0)} />
        <KpiCard label="Receita" value={fmtCurrency(totals.revenue, 0)} />
        <KpiCard label="ROAS" value={`${totals.roas.toFixed(2)}x`} badge={totals.roas >= 3 ? 'green' : totals.roas >= 1.5 ? 'yellow' : 'red'} />
        <KpiCard label="CPR" value={fmtCurrency(totals.cpa)} badge={totals.cpa > 0 && totals.cpa <= 50 ? 'green' : totals.cpa <= 100 ? 'yellow' : 'red'} />
        <KpiCard label="CPC" value={fmtCurrency(isMeta ? totals.cpc : totals.google_cpc)} />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <KpiCard label="Conversões" value={fmtNumber(totals.conversions)} />
        <KpiCard label="Taxa Conversão" value={`${(isMeta ? totals.conversion_rate : totals.google_conversion_rate).toFixed(2)}%`} />
        <KpiCard label="CTR" value={`${totals.ctr.toFixed(2)}%`} badge={totals.ctr >= 2 ? 'green' : totals.ctr >= 1 ? 'yellow' : 'red'} />
        <KpiCard label="CPM" value={fmtCurrency(totals.cpm)} badge={totals.cpm > 0 && totals.cpm <= 20 ? 'green' : totals.cpm <= 40 ? 'yellow' : 'red'} />
        {isMeta ? <KpiCard label="Connect Rate" value={`${totals.connect_rate.toFixed(1)}%`} /> : <KpiCard label="Cliques" value={fmtNumber(totals.clicks)} />}
      </div>
    </>
  )
}

export function YampiKpiGrid({ yampiTotals }: { yampiTotals: { revenue: number; orders: number; avg_ticket: number; checkout_conversion: number; pix_approval_rate: number; cancellation_rate: number } }) {
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label="Receita" value={fmtCurrency(yampiTotals.revenue, 0)} />
        <KpiCard label="Pedidos" value={fmtNumber(yampiTotals.orders)} />
        <KpiCard label="Ticket Médio" value={fmtCurrency(yampiTotals.avg_ticket)} />
        <KpiCard label="Aprovação PIX" value={`${yampiTotals.pix_approval_rate.toFixed(2)}%`} badge={yampiTotals.pix_approval_rate >= 85 ? 'green' : yampiTotals.pix_approval_rate >= 70 ? 'yellow' : 'red'} />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-2 gap-4">
        <KpiCard label="Conversão Checkout" value={`${yampiTotals.checkout_conversion.toFixed(2)}%`} badge={yampiTotals.checkout_conversion >= 70 ? 'green' : yampiTotals.checkout_conversion >= 50 ? 'yellow' : 'red'} />
        <KpiCard label="Taxa Cancelamento" value={`${yampiTotals.cancellation_rate.toFixed(2)}%`} badge={yampiTotals.cancellation_rate <= 5 ? 'green' : yampiTotals.cancellation_rate <= 15 ? 'yellow' : 'red'} />
      </div>
    </>
  )
}

export { KpiCard }
