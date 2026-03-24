import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { parseBody, schemas } from '@/lib/api-schemas'
import { safeErrorMessage } from '@/lib/security'
import { marketplaceErrorResponse, MK_INPUT_001_MISSING_WORKSPACE, MK_AUTH_001_PERMISSION_DENIED, MK_CONFIG_001_INVALID_MARKETPLACE, MK_CONFIG_002_NO_TAX_CAPABILITY, MK_CONFIG_003_UPDATE_FAILED, MK_DATA_001_FETCH_FAILED } from '@/lib/marketplaces/errors'
import { logTaxConfigChange, logMarketplace } from '@/lib/marketplaces/observability'
import { getPropagationBoundary, buildPropagationResponse, TAX_POLICY_ID } from '@/lib/marketplaces/tax-policy'
import { MARKETPLACE_IDS } from '@/lib/marketplaces/types'
import { hasCapability } from '@/lib/marketplaces/capabilities'

export async function GET(req: NextRequest) {
  logIntegration('marketplaces_tax_config_get_called', {})
  const { searchParams } = new URL(req.url)
  const workspace_id = searchParams.get('workspace_id')
  if (!workspace_id) return marketplaceErrorResponse(MK_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return marketplaceErrorResponse({ code: 'MK-AUTH-002', userMessage: 'Não foi possível verificar seu acesso. Faça login novamente.', opsMessage: String(auth.error), retryable: true }, auth.status)

  const { data: workspaceData, error } = await createAdminClient()
    .from('workspaces')
    .select('marketplace_tax_config')
    .eq('id', auth.workspaceId)
    .single()

  if (error) return marketplaceErrorResponse(MK_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(error) })

  type TaxConfig = Record<string, { tax_rate_percent?: number; shipping_rate_percent?: number }>
  const workspace = workspaceData as { marketplace_tax_config?: TaxConfig } | null
  const result = workspace?.marketplace_tax_config || {}

  // Filter: only return config for marketplaces with tax_config capability
  const validIds = new Set(MARKETPLACE_IDS as readonly string[])
  const filtered: TaxConfig = {}
  for (const [mk, cfg] of Object.entries(result)) {
    if (validIds.has(mk) && hasCapability(mk as typeof MARKETPLACE_IDS[number], 'tax_config')) {
      filtered[mk] = cfg
    }
  }

  logMarketplace('tax_config_read', { workspace_id: auth.workspaceId, data: { total: Object.keys(result).length, valid: Object.keys(filtered).length } })
  return NextResponse.json(filtered)
}

export async function PUT(req: NextRequest) {
  logIntegration('marketplaces_tax_config_put_called', {})
  const parsed = await parseBody(req, schemas.marketplaceTaxConfig)
  if (parsed.error) return parsed.error
  const { workspace_id, config } = parsed.data

  // Validate: all keys must be valid marketplace IDs with tax_config capability
  const validIds = new Set(MARKETPLACE_IDS as readonly string[])
  const invalidKeys = Object.keys(config).filter(k => !validIds.has(k))
  if (invalidKeys.length > 0) {
    return marketplaceErrorResponse(MK_CONFIG_001_INVALID_MARKETPLACE, 400, { invalidKeys })
  }
  const noTaxCapability = Object.keys(config).filter(k => !hasCapability(k as typeof MARKETPLACE_IDS[number], 'tax_config'))
  if (noTaxCapability.length > 0) {
    return marketplaceErrorResponse(MK_CONFIG_002_NO_TAX_CAPABILITY, 400, { marketplaces: noTaxCapability })
  }

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return marketplaceErrorResponse({ code: 'MK-AUTH-002', userMessage: 'Não foi possível verificar seu acesso. Faça login novamente.', opsMessage: String(auth.error), retryable: true }, auth.status)
  if (!checkPermission(auth, 'marketplaces')) return marketplaceErrorResponse(MK_AUTH_001_PERMISSION_DENIED, 403)

  const putStart = Date.now()

  // Fetch old config for drift detection
  const { data: oldWsData } = await createAdminClient()
    .from('workspaces')
    .select('marketplace_tax_config')
    .eq('id', auth.workspaceId)
    .single()
  const oldConfig = (oldWsData as { marketplace_tax_config?: Record<string, Record<string, number>> } | null)?.marketplace_tax_config ?? {}

  // Update workspace marketplace_tax_config
  const { error: updateError } = await createAdminClient()
    .from('workspaces')
    .update({
      marketplace_tax_config: config,
      updated_at: new Date().toISOString(),
    })
    .eq('id', auth.workspaceId)

  if (updateError) return marketplaceErrorResponse(MK_CONFIG_003_UPDATE_FAILED, 500, { detail: safeErrorMessage(updateError) })

  // Propagate updated rates to current month manual metrics ONLY
  // TAX HISTORY POLICY: past months keep their original rates (fiscal snapshot).
  // Only current month and forward are updated.
  const currentMonth = getPropagationBoundary()
  for (const [marketplace, mkConfig] of Object.entries(config)) {
    const updateFields: { updated_at: string; tax_rate_percent?: number; shipping_rate_percent?: number } = {
      updated_at: new Date().toISOString(),
    }
    if (mkConfig.tax_rate_percent !== undefined) updateFields.tax_rate_percent = mkConfig.tax_rate_percent
    if (mkConfig.shipping_rate_percent !== undefined) updateFields.shipping_rate_percent = mkConfig.shipping_rate_percent

    if (updateFields.tax_rate_percent !== undefined || updateFields.shipping_rate_percent !== undefined) {
      await createAdminClient()
        .from('marketplace_manual_metrics')
        .update(updateFields)
        .eq('workspace_id', auth.workspaceId)
        .eq('marketplace', marketplace)
        .gte('date', currentMonth)
    }
  }

  // Log tax config changes with real drift detection (old vs new)
  let propagatedCount = 0
  for (const [marketplace, mkConfig] of Object.entries(config)) {
    const oldMk = oldConfig[marketplace] ?? {}
    if (mkConfig.tax_rate_percent !== undefined) {
      logTaxConfigChange(auth.workspaceId, marketplace, oldMk.tax_rate_percent, mkConfig.tax_rate_percent, 'tax_rate_percent')
    }
    if (mkConfig.shipping_rate_percent !== undefined) {
      logTaxConfigChange(auth.workspaceId, marketplace, oldMk.shipping_rate_percent, mkConfig.shipping_rate_percent, 'shipping_rate_percent')
    }
    propagatedCount++
  }
  logMarketplace('tax_config_propagated', {
    workspace_id: auth.workspaceId,
    duration_ms: Date.now() - putStart,
    message: `Propagated to ${propagatedCount} marketplaces (current month ${currentMonth}+ only)`,
    data: { propagatedCount, currentMonth, policyId: TAX_POLICY_ID },
  })

  return NextResponse.json(buildPropagationResponse(config))
}
