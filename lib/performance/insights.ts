// ═══════════════════════════════════════════════════════════════════════
// lib/performance/insights.ts
// Smart insights for Block 3 — Performance subdomain.
// Extracted from performance-utils.ts: generateInsights.
// ═══════════════════════════════════════════════════════════════════════

import { fmtCurrency } from './format'
import type { DerivedMetrics } from './dashboard'
import type { Goals } from './goals'

export type Insight = {
  title: string; body: string; bullets: string[]; type: 'warning' | 'success'; priority: number
}

export function generateInsights(metrics: DerivedMetrics, goals: Goals): Insight[] {
  if (!goals) return []
  const all: Insight[] = []

  if (goals.meta_cps > 0 && metrics.cps > goals.meta_cps * 1.15) {
    const pct = ((metrics.cps / goals.meta_cps - 1) * 100).toFixed(0)
    all.push({
      title: `CPS ${pct}% acima da meta`,
      body: `Custo por sessão de ${fmtCurrency(metrics.cps)} vs meta de ${fmtCurrency(goals.meta_cps)}. Considere:`,
      bullets: ['Reequilibrar investimento entre canais', 'Testar novos criativos', 'Focar em produtos âncora com maior volume'],
      type: 'warning', priority: 2,
    })
  }

  if (goals.meta_conversao > 0 && metrics.conversion_rate < goals.meta_conversao * 0.85) {
    const pct = ((1 - metrics.conversion_rate / goals.meta_conversao) * 100).toFixed(0)
    all.push({
      title: `Taxa de conversão ${pct}% abaixo da meta`,
      body: `Conversão de ${metrics.conversion_rate.toFixed(2)}% vs meta de ${goals.meta_conversao.toFixed(2)}%. Verifique:`,
      bullets: ['Páginas de produto e checkout', 'Funil de abandono de carrinho', 'Oferta e urgência', 'Connect rate dos anúncios'],
      type: 'warning', priority: 1,
    })
  }

  if (goals.meta_ticket > 0 && metrics.avg_ticket < goals.meta_ticket * 0.9) {
    const pct = ((1 - metrics.avg_ticket / goals.meta_ticket) * 100).toFixed(0)
    all.push({
      title: `Ticket médio ${pct}% abaixo da meta`,
      body: `Ticket de ${fmtCurrency(metrics.avg_ticket)} vs meta de ${fmtCurrency(goals.meta_ticket)}. Possíveis causas:`,
      bullets: ['Excesso de cupons de desconto', 'Mix de produtos inadequado', 'Oportunidade de order bump / upsell', 'Revisar kits e combos'],
      type: 'warning', priority: 3,
    })
  }

  if (goals.meta_roas > 0 && metrics.roas < goals.meta_roas * 0.9) {
    all.push({
      title: `ROAS ${((1 - metrics.roas / goals.meta_roas) * 100).toFixed(0)}% abaixo da meta`,
      body: 'CPS x Taxa de Conversão x Ticket Médio = Receita Faturada. Com ROAS baixo, o problema está em:',
      bullets: ['CPS muito alto → criativos ou segmentação', 'Conversão baixa → página ou oferta', 'Ticket baixo → mix de produtos'],
      type: 'warning', priority: 0,
    })
  }

  if (metrics.coupon_pct > 40) {
    all.push({
      title: `Alto uso de cupons (${metrics.coupon_pct.toFixed(1)}%)`,
      body: 'Mais de 40% dos pedidos usam cupom. Avalie impacto no ticket médio e margem.',
      bullets: [],
      type: 'warning', priority: 4,
    })
  }

  if (all.length === 0 && goals.meta_receita > 0) {
    all.push({
      title: 'Operação no ritmo',
      body: 'Receita e investimento no pace diário. Continue monitorando conversão e ticket.',
      bullets: [],
      type: 'success', priority: 10,
    })
  }

  all.sort((a, b) => a.priority - b.priority)
  return all.slice(0, 3)
}
