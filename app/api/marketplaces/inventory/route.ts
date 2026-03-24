import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from "next/server"
import { verifyWorkspaceAccess, checkPermission } from "@/lib/api-auth"
import { safeErrorMessage } from "@/lib/security"
import { marketplaceErrorResponse, MK_INPUT_001_MISSING_WORKSPACE, MK_SYNC_002_INVENTORY_FAILED , MK_AUTH_001_PERMISSION_DENIED } from "@/lib/marketplaces/errors"
import { fetchInventoryItems } from "@/lib/marketplaces/db"
import { assessSubdomainHealth } from "@/lib/marketplaces/health-model"
import { logMarketplace, withTiming } from "@/lib/marketplaces/observability"

export async function GET(req: NextRequest) {
  logIntegration('marketplaces_inventory_get_called', {})
  const workspace_id = req.nextUrl.searchParams.get("workspace_id")
  if (!workspace_id) {
    return marketplaceErrorResponse(MK_INPUT_001_MISSING_WORKSPACE, 400)
  }

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ("error" in auth) return marketplaceErrorResponse({ code: "MK-AUTH-002", userMessage: "Não foi possível verificar seu acesso. Faça login novamente.", opsMessage: String(auth.error), retryable: true }, auth.status)
  if (!checkPermission(auth, 'marketplaces')) return marketplaceErrorResponse(MK_AUTH_001_PERMISSION_DENIED, 403)

  const { result: { data, error }, duration_ms } = await withTiming(() => fetchInventoryItems(auth.workspaceId))

  if (error) {
    logMarketplace("inventory_fetch_error", { level: "error", marketplace: "mercadolivre", workspace_id: auth.workspaceId, message: safeErrorMessage(error) })
    return marketplaceErrorResponse(MK_SYNC_002_INVENTORY_FAILED, 500)
  }

  // Health assessment for inventory subdomain
  const lastUpdate = data.length > 0 ? data.reduce((latest, i) => (i.updated_at && i.updated_at > latest ? i.updated_at : latest), "") : null
  const health = assessSubdomainHealth("auto", lastUpdate, data.length > 0)

  logMarketplace("inventory_fetched", { marketplace: "mercadolivre", workspace_id: auth.workspaceId, duration_ms, message: `${data.length} items`, data: { count: data.length, health } })

  return NextResponse.json({ items: data, health })
}
