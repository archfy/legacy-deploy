// ═══════════════════════════════════════════════════════════════════════
// lib/performance/report.ts
// AI report generation for Block 3 — Métricas subdomain.
// Extracted from app/api/metricas/relatorio/route.ts.
// ═══════════════════════════════════════════════════════════════════════

import type { AdsTotals, FunnelStep, EnrichedCampaignRow } from './metrics'

export type ReportInput = {
  totals: AdsTotals
  funnel: FunnelStep[]
  campaigns: Pick<EnrichedCampaignRow, 'name' | 'spend' | 'revenue' | 'roas' | 'cpr' | 'cpc' | 'conversions'>[]
  period: string
}

export const REPORT_SYSTEM_PROMPT = `Você é um analista sênior de mídia especializado em e-commerce brasileiro.
Analise os dados de Meta Ads e gere um relatório executivo com:

## VISÃO GERAL DO PERÍODO

## MÉTRICAS PRINCIPAIS
| Métrica | Valor | Avaliação |
Inclui: Valor Gasto, Receita, ROAS, CPA, Conversões, Taxa de Conversão, CTR, CPM, CPS, CPC, Connect Rate
Use benchmarks reais de e-commerce BR. Avaliação: 🟢 Bom | 🟡 Atenção | 🔴 Crítico

## FUNIL DE CONVERSÃO
Cliques no Link → Visualização da Página de Destino (Connect Rate%) → Checkout → Pagamento → Compra
Para cada etapa: total de eventos | custo por evento | % conversão para próxima etapa
Destaque em negrito a etapa com maior queda.

## CAMPANHAS POR GASTO
| Campanha | Gasto | Receita | ROAS | CPA | Conv. |

## TOP 3 INSIGHTS
1. insight crítico
2. oportunidade
3. tendência

## AÇÕES RECOMENDADAS
3 a 5 ações por ordem de impacto.

Regras:
- Use valores em R$ (BRL)
- Benchmarks e-commerce BR: ROAS bom ≥3x, CTR bom ≥2%, CPM bom ≤R$20, CPA bom ≤R$50
- Seja direto e prático, sem enrolação
- Markdown puro, sem blocos de código`

export function buildReportPayload(input: ReportInput): { systemPrompt: string; userMessage: string } {
  const dataContext = JSON.stringify({
    totals: input.totals,
    funnel: input.funnel,
    campaigns: input.campaigns,
    period: input.period,
  }, null, 2)

  return {
    systemPrompt: REPORT_SYSTEM_PROMPT,
    userMessage: `Analise os dados de performance do período "${input.period}" e gere o relatório executivo:\n\n${dataContext}`,
  }
}

export function prepareReportCampaigns(
  campaigns: { name: string; spend: number; revenue: number; clicks: number; outbound_clicks: number; conversions: number }[],
  isMeta: boolean,
  limit = 15,
) {
  return campaigns.slice(0, limit).map(c => {
    const cpc = isMeta
      ? (c.outbound_clicks > 0 ? c.spend / c.outbound_clicks : 0)
      : (c.clicks > 0 ? c.spend / c.clicks : 0)
    return {
      name: c.name,
      spend: c.spend,
      revenue: c.revenue,
      roas: c.spend > 0 ? c.revenue / c.spend : 0,
      cpr: c.conversions > 0 ? c.spend / c.conversions : 0,
      cpc,
      conversions: c.conversions,
    }
  })
}

// ── Fallback report (no LLM) ────────────────────────────────────────

export function generateFallbackReport(input: ReportInput): { report: string; fallback: true; reason: string } {
  const t = input.totals
  const spend = Number(t.spend) || 0
  const revenue = Number(t.revenue) || 0
  const roas = spend > 0 ? (revenue / spend).toFixed(2) : '—'
  const conversions = Number(t.conversions) || 0
  const cpa = conversions > 0 ? (spend / conversions).toFixed(2) : '—'
  const topCamps = input.campaigns.slice(0, 5)

  const lines = [
    `## Resumo Quantitativo — ${input.period}`,
    '',
    `> ⚠️ O relatório narrativo está temporariamente indisponível. Este é um resumo automático dos dados.`,
    '',
    `| Métrica | Valor |`,
    `|---|---|`,
    `| Investimento | R$ ${spend.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} |`,
    `| Receita | R$ ${revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} |`,
    `| ROAS | ${roas}x |`,
    `| Conversões | ${conversions} |`,
    `| CPA | R$ ${cpa} |`,
  ]

  if (topCamps.length > 0) {
    lines.push('', '### Top Campanhas', '', '| Campanha | Investimento | Receita | ROAS |', '|---|---|---|---|')
    for (const c of topCamps) {
      const cRoas = c.spend > 0 ? (c.revenue / c.spend).toFixed(1) : '—'
      lines.push(`| ${c.name.slice(0, 40)} | R$ ${c.spend.toFixed(0)} | R$ ${c.revenue.toFixed(0)} | ${cRoas}x |`)
    }
  }

  return { report: lines.join('\n'), fallback: true, reason: 'report_unavailable_provider' }
}
