import { logPerformance } from '@/lib/performance/observability'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'
import { forecastSchemas } from '@/lib/api-schemas'

const SALES_FORECAST_SELECT = 'id, workspace_id, year, month, channel, is_realizado, faturamento_bruto, pedidos, investimento_midia, imposto_pct, cmv_pct, taxas_pct, comissao_marketplace_pct, cancelamento_pct, logistica_rs, imported_from_midia_plan, created_at, updated_at'

type SalesForecastRow = {
  faturamento_bruto: number | null
  pedidos: number | null
  investimento_midia: number | null
  imposto_pct: number | null
  cmv_pct: number | null
  taxas_pct: number | null
  comissao_marketplace_pct: number | null
  cancelamento_pct: number | null
  logistica_rs: number | null
  imported_from_midia_plan: boolean | null
}

type SalesForecastInsert = SalesForecastRow & {
  workspace_id: string
  year: number
  month: number
  channel: string
  is_realizado: boolean
  updated_at: string
}

export async function GET(req: NextRequest) {
  logPerformance('sales_forecast_get_called', {})
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  if (!workspace_id) return NextResponse.json({ error: 'workspace_id required' }, { status: 400 })
  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const year = parseInt(req.nextUrl.searchParams.get('year') || '')
  if (!year) return NextResponse.json({ error: 'year required' }, { status: 400 })

  const { data, error } = await createAdminClient()
    .from('sales_forecast')
    .select(SALES_FORECAST_SELECT)
    .eq('workspace_id', auth.workspaceId)
    .eq('year', year)
    .order('channel')
    .order('month')

  if (error) return NextResponse.json({ error: safeErrorMessage(error) }, { status: 500 })
  return NextResponse.json({ forecasts: data || [] })
}

export async function POST(req: NextRequest) {
  logPerformance('sales_forecast_post_called', {})
  const raw = await req.json().catch(() => null)
  const parsed = forecastSchemas.forecastUpsert.safeParse(raw)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 422 })
  const body = parsed.data
  const { workspace_id, year, month, channel } = body

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'business_plan.sales_forecast')) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })

  const isRealizado = body.is_realizado ?? false

  // Get existing data to preserve fields not being updated
  const existingQuery = createAdminClient()
    .from('sales_forecast')
    .select('faturamento_bruto, pedidos, investimento_midia, imposto_pct, cmv_pct, taxas_pct, comissao_marketplace_pct, cancelamento_pct, logistica_rs, imported_from_midia_plan')
    .eq('workspace_id', auth.workspaceId)
    .eq('year', year)
    .eq('month', month)
    .eq('channel', channel)
    .eq('is_realizado', isRealizado)

  const { data: existing } = await existingQuery.single()

  const existingForecast = existing as SalesForecastRow | null
  const upsertData: SalesForecastInsert = {
    workspace_id: auth.workspaceId,
    year,
    month,
    channel,
    is_realizado: isRealizado,
    faturamento_bruto: body.faturamento_bruto ?? existingForecast?.faturamento_bruto ?? null,
    pedidos: body.pedidos ?? existingForecast?.pedidos ?? null,
    investimento_midia: body.investimento_midia ?? existingForecast?.investimento_midia ?? null,
    imposto_pct: body.imposto_pct ?? existingForecast?.imposto_pct ?? null,
    cmv_pct: (body.cmv_pct ?? existingForecast?.cmv_pct ?? null) as number | null,
    taxas_pct: (body.taxas_pct ?? existingForecast?.taxas_pct ?? null) as number | null,
    comissao_marketplace_pct: (body.comissao_marketplace_pct ?? existingForecast?.comissao_marketplace_pct ?? null) as number | null,
    cancelamento_pct: (body.cancelamento_pct ?? existingForecast?.cancelamento_pct ?? null) as number | null,
    logistica_rs: (body.logistica_rs ?? existingForecast?.logistica_rs ?? null) as number | null,
    imported_from_midia_plan: (body.imported_from_midia_plan ?? existingForecast?.imported_from_midia_plan ?? false) as boolean | null,
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await createAdminClient()
    .from('sales_forecast')
    .upsert(upsertData, { onConflict: 'workspace_id: auth.workspaceId,year,month,channel,is_realizado' })
    .select(SALES_FORECAST_SELECT)
    .single()

  if (error) return NextResponse.json({ error: safeErrorMessage(error) }, { status: 500 })
  return NextResponse.json({ forecast: data })
}

/** DELETE a channel's data for a workspace/year */
export async function DELETE(req: NextRequest) {
  logPerformance('sales_forecast_delete_called', {})
  const raw = await req.json().catch(() => null)
  const parsed = forecastSchemas.forecastUpsert.pick({ workspace_id: true, year: true, channel: true }).safeParse(raw)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 422 })
  const { workspace_id, year, channel } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'business_plan.sales_forecast')) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })

  if (!year || !channel || channel === 'ecommerce' || channel === 'consolidado') {
    return NextResponse.json({ error: 'Cannot delete this channel' }, { status: 400 })
  }

  const { error } = await createAdminClient()
    .from('sales_forecast')
    .delete()
    .eq('workspace_id', auth.workspaceId)
    .eq('year', year)
    .eq('channel', channel)

  if (error) return NextResponse.json({ error: safeErrorMessage(error) }, { status: 500 })
  return NextResponse.json({ ok: true })
}
