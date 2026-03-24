import { parseBody, schemas } from '@/lib/api-schemas'
import { NextRequest } from 'next/server'
import { verifyWorkspaceAccess, checkPermission, canWrite } from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { resolveYampiAlias, createYampiCoupon } from '@/lib/influencers/coupons'
import { logInfluencer, INF_EVENTS, withTiming, INF_DEP_EVENTS, INF_MUTATION_EVENTS } from '@/lib/influencers/observability'
import { infErrorResponse, INF_AUTH_001_UNAUTHORIZED, INF_AUTH_002_FORBIDDEN, INF_AUTH_003_WRITE_DENIED, INF_INPUT_003_MISSING_COUPON, INF_DATA_003_COUPON_CREATE_FAILED, INF_DATA_009_YAMPI_NOT_CONFIGURED, INF_DATA_010_YAMPI_ALIAS, INF_DATA_011_YAMPI_NETWORK } from '@/lib/influencers/errors'
import { resolveOperationId, mutationOk, mutationFail } from '@/lib/shared/mutation-response'
import { checkReceipt, recordReceipt, serverContentHash } from '@/lib/shared/mutation-receipts'

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, schemas.createCoupon)
  if (parsed.error) return parsed.error
  const { workspace_id, coupon_code, discount_type, discount_value, max_uses } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return infErrorResponse(INF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.influencers')) return infErrorResponse(INF_AUTH_002_FORBIDDEN, 403)
  if (!canWrite(auth)) return infErrorResponse(INF_AUTH_003_WRITE_DENIED, 403)
  if (!coupon_code || !discount_type || !discount_value) return infErrorResponse(INF_INPUT_003_MISSING_COUPON, 400)

  // ── Server-side idempotency ────────────────────────────────────────
  const hash = serverContentHash({ coupon_code, discount_type, discount_value })
  const receipt = await checkReceipt(auth.workspaceId, 'influencers', 'create_coupon', hash)
  if (receipt.isReplay) {
    logInfluencer(INF_MUTATION_EVENTS.COUPON_CREATE_REPLAYED, { workspace_id: auth.workspaceId, data: { operation_id: receipt.operation_id, coupon_code } })
    return mutationOk(receipt.operation_id, receipt.response_data, { replay: true })
  }

  const opId = resolveOperationId(parsed.data as Record<string, unknown>, 'influencers', 'create_coupon')
  logInfluencer(INF_MUTATION_EVENTS.COUPON_CREATE_STARTED, { workspace_id: auth.workspaceId, data: { operation_id: opId, coupon_code } })

  // Check Yampi integration exists first (INF_DATA_009), then resolve alias (INF_DATA_010)
  const { data: yampiInt } = await createAdminClient().from('workspace_integrations').select('id').eq('workspace_id', auth.workspaceId).eq('provider', 'yampi').single()
  if (!yampiInt) {
    logInfluencer(INF_DEP_EVENTS.YAMPI_OPERATION_BLOCKED, { workspace_id: auth.workspaceId, data: { operation: 'create_coupon', reason: 'not_configured', code: INF_DATA_009_YAMPI_NOT_CONFIGURED.code } })
    return mutationFail(opId, 400, { code: INF_DATA_009_YAMPI_NOT_CONFIGURED.code, reason_code: 'yampi_not_configured', message: INF_DATA_009_YAMPI_NOT_CONFIGURED.userMessage, retryable: false })
  }
  const alias = await resolveYampiAlias(auth.workspaceId)
  if (!alias) {
    logInfluencer(INF_DEP_EVENTS.YAMPI_OPERATION_BLOCKED, { workspace_id: auth.workspaceId, data: { operation: 'create_coupon', reason: 'alias_not_resolved', code: INF_DATA_010_YAMPI_ALIAS.code } })
    return mutationFail(opId, 400, { code: INF_DATA_010_YAMPI_ALIAS.code, reason_code: 'yampi_alias_not_resolved', message: INF_DATA_010_YAMPI_ALIAS.userMessage, retryable: true })
  }

  try {
    const { result, duration_ms } = await withTiming(() => createYampiCoupon(alias, { coupon_code, discount_type, discount_value, max_uses }))
    if ('error' in result && result.error) {
      logInfluencer(INF_MUTATION_EVENTS.COUPON_CREATE_FAILED, { workspace_id: auth.workspaceId, data: { operation_id: opId, coupon_code } })
      return mutationFail(opId, 500, { code: INF_DATA_003_COUPON_CREATE_FAILED.code, reason_code: 'yampi_coupon_api_error', message: String(result.error), retryable: true })
    }
    logInfluencer(INF_MUTATION_EVENTS.COUPON_CREATE_SUCCEEDED, { workspace_id: auth.workspaceId, duration_ms, data: { operation_id: opId, coupon_code } })
    logInfluencer(INF_EVENTS.INFLUENCER_COUPON_CREATED, { workspace_id: auth.workspaceId, duration_ms, data: { coupon_code } })

    await recordReceipt(auth.workspaceId, 'influencers', 'create_coupon', opId, hash, result)
    return mutationOk(opId, result)
  } catch (err) {
    logInfluencer(INF_MUTATION_EVENTS.COUPON_CREATE_FAILED, { workspace_id: auth.workspaceId, data: { operation_id: opId, error: String(err) } })
    return mutationFail(opId, 502, { code: INF_DATA_011_YAMPI_NETWORK.code, reason_code: 'yampi_network_error', message: err instanceof Error ? err.message : INF_DATA_011_YAMPI_NETWORK.userMessage, retryable: true })
  }
}
