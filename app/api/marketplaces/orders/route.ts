import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { parseBody, schemas } from '@/lib/api-schemas'
import { safeErrorMessage } from '@/lib/security'
import { marketplaceErrorResponse, MK_DATA_003_METRICS_RPC_FAILED, MK_AUTH_001_PERMISSION_DENIED } from '@/lib/marketplaces/errors'
import { fetchMlMetrics, fetchMlTopProducts } from '@/lib/marketplaces/db'
import { assessSubdomainHealth } from '@/lib/marketplaces/health-model'
import { logMarketplace, withTiming } from '@/lib/marketplaces/observability'

export async function POST(req: NextRequest) {
  logIntegration('marketplaces_orders_post_called', {})
  const parsed = await parseBody(req, schemas.marketplaceOrders)
  if (parsed.error) return parsed.error
  const { workspace_id, date_from, date_to } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return marketplaceErrorResponse({ code: 'MK-AUTH-002', userMessage: 'Não foi possível verificar seu acesso. Faça login novamente.', opsMessage: String(auth.error), retryable: true }, auth.status)
  if (!checkPermission(auth, 'marketplaces')) return marketplaceErrorResponse(MK_AUTH_001_PERMISSION_DENIED, 403)

  const { result: [metricsRes, topRes], duration_ms } = await withTiming(() =>
    Promise.all([
      fetchMlMetrics(auth.workspaceId, date_from, date_to),
      fetchMlTopProducts(auth.workspaceId, date_from, date_to),
    ])
  )

  if (metricsRes.error) {
    logMarketplace('orders_rpc_error', { level: 'error', marketplace: 'mercadolivre', workspace_id: auth.workspaceId, message: safeErrorMessage(metricsRes.error) })
    return marketplaceErrorResponse(MK_DATA_003_METRICS_RPC_FAILED, 500, { rpc: 'get_ml_metrics' })
  }
  if (topRes.error) {
    logMarketplace('top_products_rpc_error', { level: 'error', marketplace: 'mercadolivre', workspace_id: auth.workspaceId, message: safeErrorMessage(topRes.error) })
    return marketplaceErrorResponse(MK_DATA_003_METRICS_RPC_FAILED, 500, { rpc: 'get_ml_top_products' })
  }

  const hasData = Number(metricsRes.data?.total_orders ?? 0) > 0
  const ordersHealth = assessSubdomainHealth('auto', hasData ? new Date().toISOString() : null, hasData)

  logMarketplace('orders_fetched', { marketplace: 'mercadolivre', workspace_id: auth.workspaceId, duration_ms, data: { orders: metricsRes.data?.total_orders, topProducts: topRes.data?.length, health: ordersHealth } })

  return NextResponse.json({
    metrics: metricsRes.data,
    top_products: topRes.data ?? [],
    health: ordersHealth,
  })
}
