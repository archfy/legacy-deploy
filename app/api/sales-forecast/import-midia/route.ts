import { logPerformance } from '@/lib/performance/observability'
import { parseBody, forecastSchemas } from '@/lib/api-schemas'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import {
  KEY_METRICS, MONTHS, resolveValue, calcAllMonths,
  type KeyValues,
} from '@/lib/utils/media-plan-calc'
import type { Json } from '@/lib/types/database'

/**
 * Import data from Midia Plan into Sales Forecast (ecommerce channel).
 *
 * Replicates the EXACT frontend calculation including minInvest propagation:
 * 1. Fetch all key metrics + media plan metadata
 * 2. resolveValue() for delta_pct chains
 * 3. Apply minInvest propagation (Math.max for SPEND_META/GOOGLE/INFLUENCER)
 * 4. calcAllMonths() to compute result metrics
 * 5. Map: REV_BILLED → faturamento_bruto, ORD_BILLED → pedidos, SPEND_TOTAL → investimento_midia
 */
export async function POST(req: NextRequest) {
  logPerformance('sales_forecast_import_midia_post_called', {})
  const parsed = await parseBody(req, forecastSchemas.forecastImportMidia)
  if (parsed.error) return parsed.error
  const body = parsed.data
  const { workspace_id, year } = body

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'business_plan.sales_forecast')) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })

  if (!year) return NextResponse.json({ error: 'year required' }, { status: 400 })

  // Find the media plan for this workspace/year (including metadata for minInvest)
  const { data: mediaPlan } = await createAdminClient()
    .from('media_plans')
    .select('id, metadata')
    .eq('workspace_id', workspace_id)
    .eq('year', year)
    .eq('plan_type', 'media')
    .single()

  if (!mediaPlan) {
    return NextResponse.json({ error: 'Midia Plan não encontrado para este ano' }, { status: 404 })
  }

  // Get ALL key metrics from the media plan
  const { data: metrics } = await createAdminClient()
    .from('media_plan_metrics')
    .select('metric_key, month, value_numeric, delta_pct, input_mode')
    .eq('media_plan_id', mediaPlan.id)

  if (!metrics || metrics.length === 0) {
    return NextResponse.json({ error: 'Nenhum dado encontrado no Midia Plan' }, { status: 404 })
  }

  // Build raw cell data (same format as PlannerClient uses)
  const rawCells: Record<string, Record<number, { value: number | null; delta_pct: number | null; mode: 'value' | 'delta_pct' }>> = {}
  for (const m of metrics) {
    if (!rawCells[m.metric_key]) rawCells[m.metric_key] = {}
    rawCells[m.metric_key][m.month] = {
      value: m.value_numeric,
      delta_pct: m.delta_pct,
      mode: (m.input_mode as 'value' | 'delta_pct') ?? 'value',
    }
  }

  // Resolve key values with minInvest propagation (mirrors PlannerClient keyValues useMemo)
  const planMetadata =
    mediaPlan?.metadata && typeof mediaPlan.metadata === 'object' && !Array.isArray(mediaPlan.metadata)
      ? (mediaPlan.metadata as Record<string, Json>)
      : undefined
  const minInvestData = planMetadata?.minimo_investimento as
    Record<string, { enabled: boolean; pct: number; meta_pct: number; google_pct: number; influencer_pct: number }> | undefined

  const keyValues: KeyValues = {}
  for (const key of KEY_METRICS) {
    keyValues[key] = {}
    for (const month of MONTHS) {
      let val = resolveValue(key, month, rawCells)

      // MinInvest propagation — exact same logic as PlannerClient
      const cfg = minInvestData?.[String(month)]
      if (cfg?.enabled) {
        const receita = resolveValue('RECEITA_META', month, rawCells)
        const totalMin = receita * cfg.pct / 100
        if (key === 'SPEND_META') val = Math.max(val, Math.round(totalMin * cfg.meta_pct / 100))
        if (key === 'SPEND_GOOGLE') val = Math.max(val, Math.round(totalMin * cfg.google_pct / 100))
        if (key === 'SPEND_INFLUENCER') val = Math.max(val, Math.round(totalMin * cfg.influencer_pct / 100))
      }

      keyValues[key][month] = val
    }
  }

  // Calculate all result metrics
  const results = calcAllMonths(keyValues)

  // Map to Sales Forecast format — permissive: import any month with any data
  const byMonth: Record<number, { faturamento_bruto: number; pedidos: number; investimento_midia: number }> = {}
  for (const month of MONTHS) {
    const r = results[month]
    if (!r) continue

    // Check if this month has ANY key metric filled (not just computed results)
    const hasKeyData = KEY_METRICS.some(k => (keyValues[k]?.[month] ?? 0) !== 0)
    const hasResultData = r.REV_BILLED !== 0 || r.ORD_BILLED !== 0 || r.SPEND_TOTAL !== 0

    if (!hasKeyData && !hasResultData) continue

    byMonth[month] = {
      faturamento_bruto: r.REV_BILLED,
      pedidos: Math.round(r.ORD_BILLED),
      investimento_midia: r.SPEND_TOTAL,
    }
  }

  if (Object.keys(byMonth).length === 0) {
    return NextResponse.json({ error: 'Midia Plan não tem dados preenchidos (preencha métricas primeiro)' }, { status: 404 })
  }

  // Upsert each month into sales_forecast (ecommerce channel)
  let imported = 0
  for (const [monthStr, values] of Object.entries(byMonth)) {
    const month = parseInt(monthStr)
    if (isNaN(month)) continue

    // Get existing data to preserve imposto_pct, cmv_pct, taxas_pct
    const { data: existing } = await createAdminClient()
      .from('sales_forecast')
      .select('imposto_pct, cmv_pct, taxas_pct')
      .eq('workspace_id', workspace_id)
      .eq('year', year)
      .eq('month', month)
      .eq('channel', 'ecommerce')
      .eq('is_realizado', false)
      .single()

    const { error } = await createAdminClient()
      .from('sales_forecast')
      .upsert({
        workspace_id,
        year,
        month,
        channel: 'ecommerce',
        is_realizado: false,
        faturamento_bruto: values.faturamento_bruto,
        pedidos: values.pedidos,
        investimento_midia: values.investimento_midia,
        imposto_pct: existing?.imposto_pct ?? null,
        cmv_pct: existing?.cmv_pct ?? null,
        taxas_pct: existing?.taxas_pct ?? null,
        imported_from_midia_plan: true,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'workspace_id,year,month,channel,is_realizado' })

    if (!error) imported++
  }

  return NextResponse.json({ imported, months: Object.keys(byMonth).length })
}
