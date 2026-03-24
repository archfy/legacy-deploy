import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseBody, z } from '@/lib/api-schemas'
import { safeErrorMessage } from '@/lib/security'
import { marketplaceErrorResponse, MK_AUTH_001_PERMISSION_DENIED, MK_DATA_002_SAVE_FAILED } from '@/lib/marketplaces/errors'
import { MANUAL_MARKETPLACE_IDS } from '@/lib/marketplaces/marketplace-registry'
import { logManualEntry, logMarketplace } from '@/lib/marketplaces/observability'
import { assessSubdomainHealth } from '@/lib/marketplaces/health-model'

const validManual = new Set<string>(MANUAL_MARKETPLACE_IDS)

const manualEntrySchema = z.object({
  workspace_id: z.string().uuid(),
  marketplace: z.string().refine(v => validManual.has(v), {
    message: 'Invalid marketplace — must be one of: ' + MANUAL_MARKETPLACE_IDS.join(', '),
  }),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  revenue: z.number().min(0).optional(),
  orders: z.number().int().min(0).optional(),
})

export async function POST(req: NextRequest) {
  logIntegration('marketplaces_manual_entry_post_called', {})
  // ── Validate input ──
  const parsed = await parseBody(req, manualEntrySchema)
  if (parsed.error) return parsed.error
  const { workspace_id, marketplace, date, revenue, orders } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return marketplaceErrorResponse({ code: 'MK-AUTH-002', userMessage: 'Não foi possível verificar seu acesso. Faça login novamente.', opsMessage: String(auth.error), retryable: true }, auth.status)
  if (!checkPermission(auth, 'marketplaces')) return marketplaceErrorResponse(MK_AUTH_001_PERMISSION_DENIED, 403)

  const adminSupabase = createAdminClient()
  const entryStart = Date.now()

  // Get tax config from workspace to apply rates
  const { data: workspaceData } = await adminSupabase
    .from('workspaces')
    .select('marketplace_tax_config')
    .eq('id', workspace_id)
    .single()

  const workspace = workspaceData as { marketplace_tax_config?: Record<string, Record<string, number>> } | null
  const taxConfig = workspace?.marketplace_tax_config || {}
  const mkConfig = taxConfig[marketplace] || {}
  const taxRatePct = Number(mkConfig.tax_rate_percent || 0)
  const shippingRatePct = Number(mkConfig.shipping_rate_percent || 0)

  const { data, error } = await adminSupabase
    .from('marketplace_manual_metrics')
    .upsert(
      {
        workspace_id: auth.workspaceId,
        marketplace,
        date,
        revenue: revenue ?? 0,
        orders: orders ?? 0,
        tax_rate_percent: taxRatePct,
        shipping_rate_percent: shippingRatePct,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'workspace_id,marketplace,date' }
    )
    .select()
    .single()

  if (error) {
    logMarketplace('manual_entry_error', { level: 'error', marketplace, workspace_id: auth.workspaceId, message: safeErrorMessage(error) })
    return marketplaceErrorResponse(MK_DATA_002_SAVE_FAILED, 500, { marketplace })
  }

  const health = assessSubdomainHealth('manual', new Date().toISOString(), true)
  logManualEntry(auth.workspaceId, marketplace, date, revenue ?? 0)
  logMarketplace('manual_entry_complete', { marketplace, workspace_id: auth.workspaceId, duration_ms: Date.now() - entryStart })
  return NextResponse.json({ ...data, health })
}
