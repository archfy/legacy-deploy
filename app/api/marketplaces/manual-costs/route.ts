import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { parseBody, schemas } from '@/lib/api-schemas'
import { safeErrorMessage } from '@/lib/security'
import { marketplaceErrorResponse, MK_INPUT_001_MISSING_WORKSPACE, MK_INPUT_003_MISSING_DATES, MK_INPUT_004_INVALID_DATE_FORMAT, MK_AUTH_001_PERMISSION_DENIED, MK_DATA_001_FETCH_FAILED, MK_DATA_002_SAVE_FAILED } from '@/lib/marketplaces/errors'
import { fetchManualCosts, upsertManualCosts } from '@/lib/marketplaces/db'
import { logMarketplace, withTiming } from '@/lib/marketplaces/observability'
import { assessSubdomainHealth } from '@/lib/marketplaces/health-model'

export async function GET(req: NextRequest) {
  logIntegration('marketplaces_manual_costs_get_called', {})
  const { searchParams } = new URL(req.url)
  const workspace_id = searchParams.get('workspace_id')
  const date_from = searchParams.get('date_from')
  const date_to = searchParams.get('date_to')

  if (!workspace_id) return marketplaceErrorResponse(MK_INPUT_001_MISSING_WORKSPACE, 400)
  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return marketplaceErrorResponse({ code: 'MK-AUTH-002', userMessage: 'Não foi possível verificar seu acesso. Faça login novamente.', opsMessage: String(auth.error), retryable: true }, auth.status)
  if (!date_from || !date_to) return marketplaceErrorResponse(MK_INPUT_003_MISSING_DATES, 400)

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date_from) || !/^\d{4}-\d{2}-\d{2}$/.test(date_to)) {
    return marketplaceErrorResponse(MK_INPUT_004_INVALID_DATE_FORMAT, 400)
  }

  const monthFrom = date_from.slice(0, 7) + '-01'
  const monthTo = date_to.slice(0, 7) + '-01'

  const { result: { data: rows, error }, duration_ms: getDuration } = await withTiming(() => fetchManualCosts(auth.workspaceId, monthFrom, monthTo))

  if (error) return marketplaceErrorResponse(MK_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(error) })

  const totals = {
    ml_ads_cost: rows.reduce((sum, row) => sum + Number(row.ml_ads_cost || 0), 0),
    ml_fulfillment_cost: rows.reduce((sum, row) => sum + Number(row.ml_fulfillment_cost || 0), 0),
    ml_return_fee: rows.reduce((sum, row) => sum + Number(row.ml_return_fee || 0), 0),
    ml_other_fees: rows.reduce((sum, row) => sum + Number(row.ml_other_fees || 0), 0),
    months: rows,
  }

  const lastUpdate = rows.length > 0 ? rows[rows.length - 1].updated_at : null
  const costsHealth = assessSubdomainHealth('manual', lastUpdate, rows.length > 0)

  logMarketplace('manual_costs_fetched', { workspace_id: auth.workspaceId, duration_ms: getDuration, message: `${rows.length} months`, data: { monthFrom, monthTo, count: rows.length, health: costsHealth } })

  return NextResponse.json({ ...totals, health: costsHealth })
}

export async function POST(req: NextRequest) {
  logIntegration('marketplaces_manual_costs_post_called', {})
  const parsed = await parseBody(req, schemas.marketplaceManualCosts)
  if (parsed.error) return parsed.error
  const { workspace_id, month, ml_ads_cost, ml_fulfillment_cost, ml_return_fee, ml_other_fees, notes } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return marketplaceErrorResponse({ code: 'MK-AUTH-002', userMessage: 'Não foi possível verificar seu acesso. Faça login novamente.', opsMessage: String(auth.error), retryable: true }, auth.status)
  if (!checkPermission(auth, 'marketplaces')) return marketplaceErrorResponse(MK_AUTH_001_PERMISSION_DENIED, 403)

  const { data, error } = await upsertManualCosts({
    workspace_id: auth.workspaceId, month,
    ml_ads_cost, ml_fulfillment_cost, ml_return_fee, ml_other_fees, notes,
  })

  if (error) {
    logMarketplace('manual_costs_save_error', { level: 'error', workspace_id: auth.workspaceId, message: safeErrorMessage(error) })
    return marketplaceErrorResponse(MK_DATA_002_SAVE_FAILED, 500)
  }

  logMarketplace('manual_costs_saved', { workspace_id: auth.workspaceId, message: `ML manual costs saved for ${month}`, data: { month, ml_ads_cost, ml_fulfillment_cost } })
  return NextResponse.json(data)
}
