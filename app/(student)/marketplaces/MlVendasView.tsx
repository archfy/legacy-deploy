'use client'

import { formatBRL } from '@/lib/marketplaces/utils'
import type { DataHealth } from '@/lib/marketplaces/types'
import DataQualityBanner from './DataQualityBanner'
import type { Metrics, ManualCosts, TopProduct, Claim, Period } from './marketplace-ui-types'
import { PERIODS } from './marketplace-ui-types'
import {
  SectionTitle, KPICard, AutoCostCard, ManualCostCard,
  TotalCostCard, ResultCard,
} from './MarketplaceComponents'

export type MlVendasViewProps = {
  period: Period
  setPeriod: (p: Period) => void
  customFrom: string
  customTo: string
  setCustomFrom: (v: string) => void
  setCustomTo: (v: string) => void
  appliedFrom: string
  appliedTo: string
  setAppliedFrom: (v: string) => void
  setAppliedTo: (v: string) => void
  syncing: boolean
  syncMsg: { type: 'success' | 'error'; text: string } | null
  handleSync: () => void
  loading: boolean
  metrics: Metrics
  manualCosts: ManualCosts
  saveManualCost: (field: keyof ManualCosts, value: number) => void
  topProducts: TopProduct[]
  claims: Claim[]
  totalManualCosts: number
  totalAutoFees: number
  totalAllCosts: number
  vendasLiquidas: number
  hasManualCosts: boolean
  margin: number
  ordersHealth?: DataHealth | null
  fetchError?: string | null
}

export default function MlVendasView(props: MlVendasViewProps) {
  const {
    period, setPeriod, customFrom, customTo, setCustomFrom, setCustomTo,
    setAppliedFrom, setAppliedTo,
    syncing, syncMsg, handleSync, loading,
    metrics, manualCosts, saveManualCost, topProducts, claims,
    totalManualCosts, totalAutoFees, totalAllCosts, vendasLiquidas, hasManualCosts, margin,
    ordersHealth, fetchError,
  } = props

  return (
    <>
      {/* Period Filter + Sync */}
      <div className="flex flex-wrap gap-1.5 md:gap-2">
        {PERIODS.map((p) => (
          <button
            key={p.key}
            onClick={() => setPeriod(p.key)}
            className={`px-2 py-1 md:px-3 md:py-1.5 text-xs md:text-sm rounded-lg font-medium transition-all cursor-pointer ${
              period === p.key
                ? 'bg-brand-gold text-bg-base shadow-sm'
                : 'bg-bg-card border border-border text-text-secondary hover:bg-bg-hover hover:text-text-primary'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      {period === 'custom' && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-text-muted text-xs md:text-sm">De:</span>
          <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} className="bg-bg-card border border-border rounded-lg px-2 py-1 md:px-3 md:py-1.5 text-xs md:text-sm text-text-primary flex-1 min-w-[130px]" />
          <span className="text-text-muted text-xs md:text-sm">Até:</span>
          <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} className="bg-bg-card border border-border rounded-lg px-2 py-1 md:px-3 md:py-1.5 text-xs md:text-sm text-text-primary flex-1 min-w-[130px]" />
          <button onClick={() => { setAppliedFrom(customFrom); setAppliedTo(customTo) }} disabled={!customFrom || !customTo}
            className="w-full sm:w-auto px-4 py-1.5 text-sm rounded-lg font-medium bg-brand-gold text-bg-base hover:opacity-90 transition-opacity disabled:opacity-40 cursor-pointer">Buscar</button>
        </div>
      )}
      <div className="flex items-center gap-2">
        {loading && <span className="text-xs text-text-muted">Carregando...</span>}
        {syncMsg && (
          <span className={`text-xs ${syncMsg.type === 'success' ? 'text-success' : 'text-error'}`}>
            {syncMsg.text}
          </span>
        )}
        <button onClick={handleSync} disabled={syncing}
          className="px-3 py-1.5 text-sm rounded-lg border border-border text-text-secondary hover:bg-bg-hover transition-colors disabled:opacity-50">
          {syncing ? 'Sincronizando...' : 'Atualizar dados'}
        </button>
        {ordersHealth && (
          <span className={`text-[10px] px-2 py-0.5 rounded-full border ${
            ordersHealth === 'fresh' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
            : ordersHealth === 'stale' ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
            : ordersHealth === 'error' ? 'bg-red-500/10 text-red-400 border-red-500/20'
            : 'bg-bg-surface text-text-muted border-border'
          }`}>
            {ordersHealth === 'fresh' ? 'Dados atualizados' : ordersHealth === 'stale' ? 'Dados desatualizados' : ordersHealth === 'error' ? 'Erro no sync' : 'Sem dados'}
          </span>
        )}
      </div>

      {/* Fetch error banner */}
      {fetchError && (
        <div className="bg-red-500/8 border border-red-500/25 rounded-lg px-4 py-2.5 flex items-center gap-2">
          <span className="text-red-400 text-sm">✕</span>
          <p className="text-red-400 text-xs">{fetchError}</p>
        </div>
      )}

      {/* Health-driven guidance banner */}
      <DataQualityBanner health={ordersHealth} subdomain="vendas" onSync={handleSync} syncing={syncing} />

      {/* SECTION 1: VISAO GERAL */}
      <SectionTitle title="Visão Geral" />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <KPICard label="Vendas Brutas" value={formatBRL(metrics.total_revenue)} />
        <KPICard label="Qtd Vendas" value={metrics.total_orders.toLocaleString('pt-BR')} />
        <KPICard label="Unidades Vendidas" value={metrics.total_units.toLocaleString('pt-BR')} />
        <KPICard label="Preço Médio" value={formatBRL(metrics.avg_ticket)} />
        <KPICard label="Canceladas" value={metrics.total_cancelled.toLocaleString('pt-BR')} negative />
      </div>

      {/* SECTION 2: CUSTOS */}
      <SectionTitle title="Custos" />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        <AutoCostCard label="Tarifas de Venda Totais" value={metrics.total_commission}
          tooltip="Comissão cobrada pelo Mercado Livre por cada venda realizada. Inclui tarifa fixa de R$6 por unidade em anúncios Premium. Varia entre 10% e 16% dependendo da categoria." />
        <AutoCostCard label="Tarifas de Envio" value={metrics.total_frete}
          tooltip="Custo do frete pago pelo vendedor após desconto de reputação aplicado pelo ML." />
        <ManualCostCard label="Investimento por Campanha de Publicidade" value={manualCosts.ml_ads_cost}
          tooltip="Investimento em ML Ads (Product Ads). Não disponível via API — preencha manualmente consultando Mercado Livre > Publicidade > Relatórios."
          onSave={(v) => saveManualCost('ml_ads_cost', v)} />
        <ManualCostCard label="Custos do Mercado Envios Full" value={manualCosts.ml_fulfillment_cost}
          tooltip="Custo de armazenamento e operação no fulfillment do Mercado Livre. Não disponível via API — consulte Mercado Livre > Envios Full > Custos."
          onSave={(v) => saveManualCost('ml_fulfillment_cost', v)} />
        <ManualCostCard label="Tarifas de Devolução" value={manualCosts.ml_return_fee}
          tooltip="Custos gerados por devoluções e estornos. Não disponível via API — consulte Mercado Livre > Vendas > Devoluções."
          onSave={(v) => saveManualCost('ml_return_fee', v)} />
        <ManualCostCard label="Outras Tarifas" value={manualCosts.ml_other_fees}
          tooltip="Outras cobranças diversas do Mercado Livre não categorizadas acima."
          onSave={(v) => saveManualCost('ml_other_fees', v)} />
        <TotalCostCard totalAll={totalAllCosts} totalAuto={totalAutoFees} totalManual={totalManualCosts} />
      </div>
      <p className="text-[11px] text-text-muted/60 -mt-1">Valores referentes ao período selecionado</p>

      {/* SECTION 3: RESULTADO */}
      <SectionTitle title="Resultado" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <ResultCard label="Vendas Líquidas" value={formatBRL(vendasLiquidas)} color="green"
          note={hasManualCosts ? '* Inclui custos manuais' : undefined} />
        <ResultCard label="Margem de Contribuição"
          value={metrics.total_revenue > 0 ? `${margin.toFixed(1)}%` : '—'}
          color={margin >= 30 ? 'green' : margin >= 15 ? 'yellow' : 'red'}
          note={hasManualCosts ? '* Inclui custos manuais' : undefined} />
      </div>

      {/* SECTION 4: TOP 10 ANUNCIOS */}
      <SectionTitle title="Top 10 Anúncios" />
      {topProducts.length > 0 ? (
        <div className="bg-bg-card border border-border rounded-xl p-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-text-muted text-left">
                  <th className="pb-2 pr-4 w-10">#</th>
                  <th className="pb-2 pr-4">Produto</th>
                  <th className="pb-2 pr-4 text-right">Unidades</th>
                  <th className="pb-2 pr-4 text-right">Pedidos</th>
                  <th className="pb-2 pr-4 text-right">Receita Bruta</th>
                  <th className="pb-2 text-right">Ticket Médio</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((p, i) => (
                  <tr key={i} className="border-b border-border/50 last:border-0">
                    <td className="py-2 pr-4 text-text-muted">{i + 1}</td>
                    <td className="py-2 pr-4 text-text-primary truncate max-w-[300px]">{p.title}</td>
                    <td className="py-2 pr-4 text-right text-text-secondary">{p.total_units?.toLocaleString('pt-BR') ?? '—'}</td>
                    <td className="py-2 pr-4 text-right text-text-secondary">{p.order_count?.toLocaleString('pt-BR') ?? '—'}</td>
                    <td className="py-2 pr-4 text-right text-text-secondary">{formatBRL(p.total_revenue ?? 0)}</td>
                    <td className="py-2 text-right text-text-secondary">{formatBRL(p.avg_ticket ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-bg-card border border-border rounded-xl p-6 text-center text-text-muted text-sm">
          {loading ? 'Carregando...' : 'Nenhum produto encontrado no período.'}
        </div>
      )}

      {/* Claims Summary */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <h3 className="text-sm font-semibold text-text-primary mb-3">Reclamações</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-text-muted">Total</p>
            <p className="text-xl font-bold text-red-400">{claims.length.toLocaleString('pt-BR')}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Valor Total</p>
            <p className="text-xl font-bold text-red-400">
              {formatBRL(claims.reduce((s, c) => s + (c.amount || 0), 0))}
            </p>
          </div>
        </div>
        {claims.length > 0 && (
          <div className="mt-3 pt-3 border-t border-border">
            <div className="flex flex-wrap gap-2 text-xs">
              {Object.entries(
                claims.reduce<Record<string, number>>((acc, c) => {
                  const s = c.status || 'unknown'
                  acc[s] = (acc[s] || 0) + 1
                  return acc
                }, {})
              ).map(([status, count]) => (
                <span key={status} className="px-2 py-0.5 rounded-full bg-bg-surface text-text-muted border border-border">
                  {status}: {count}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  )
}
