import { parseBody, b3Schemas } from '@/lib/api-schemas'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission, canWrite } from '@/lib/api-auth'
import { listRenewals, createRenewal, updateRenewal } from '@/lib/influencers/renewals'
import { logInfluencer, INF_EVENTS, INF_MUTATION_EVENTS, withTiming } from '@/lib/influencers/observability'
import { infErrorResponse, INF_AUTH_001_UNAUTHORIZED, INF_AUTH_002_FORBIDDEN, INF_AUTH_003_WRITE_DENIED, INF_INPUT_002_INVALID_BODY, INF_INPUT_004_INVALID_INFLUENCER_ID, INF_DATA_005_RENEWAL_FAILED } from '@/lib/influencers/errors'
import { resolveOperationId, mutationOk, mutationFail } from '@/lib/shared/mutation-response'
import { checkReceipt, recordReceipt, serverContentHash } from '@/lib/shared/mutation-receipts'

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const workspace_id = sp.get('workspace_id')
  const influencer_id = sp.get('influencer_id')

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return infErrorResponse(INF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.influencers')) return infErrorResponse(INF_AUTH_002_FORBIDDEN, 403)
  if (!influencer_id) return infErrorResponse(INF_INPUT_004_INVALID_INFLUENCER_ID, 400)

  const { result: renewals, duration_ms } = await withTiming(() => listRenewals(auth.workspaceId, influencer_id))
  logInfluencer('inf_renewals_listed', { workspace_id: auth.workspaceId, duration_ms })
  return NextResponse.json({ renewals })
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, b3Schemas.renewalCreate)
  if (parsed.error) return parsed.error
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return infErrorResponse(INF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.influencers')) return infErrorResponse(INF_AUTH_002_FORBIDDEN, 403)
  if (!canWrite(auth)) return infErrorResponse(INF_AUTH_003_WRITE_DENIED, 403)
  if (!body.influencer_id || !body.start_date) return infErrorResponse(INF_INPUT_002_INVALID_BODY, 400)

  const hash = serverContentHash({ influencer_id: body.influencer_id, start_date: body.start_date, fee_type: body.fee_type, monthly_fee: body.monthly_fee })
  const receipt = await checkReceipt(auth.workspaceId, 'influencers', 'create_renewal', hash)
  if (receipt.isReplay) {
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_REPLAYED, { workspace_id: auth.workspaceId, data: { operation_id: receipt.operation_id, action: 'create_renewal' } })
    return mutationOk(receipt.operation_id, receipt.response_data, { replay: true })
  }

  const opId = resolveOperationId(body as Record<string, unknown>, 'influencers', 'create_renewal')
  logInfluencer(INF_MUTATION_EVENTS.MUTATION_STARTED, { workspace_id: auth.workspaceId, data: { operation_id: opId, action: 'create_renewal' } })

  try {
    const { result: renewal, duration_ms } = await withTiming(() => createRenewal({ ...body, workspace_id: auth.workspaceId }))
    const responseData = { renewal }
    await recordReceipt(auth.workspaceId, 'influencers', 'create_renewal', opId, hash, responseData)
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_SUCCEEDED, { workspace_id: auth.workspaceId, data: { operation_id: opId } })
    logInfluencer(INF_EVENTS.INFLUENCER_RENEWAL_UPDATED, { workspace_id: auth.workspaceId, duration_ms, data: { influencer_id: body.influencer_id } })
    return mutationOk(opId, responseData)
  } catch (err) {
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_FAILED, { workspace_id: auth.workspaceId, message: String(err), data: { operation_id: opId } })
    return mutationFail(opId, 500, { code: INF_DATA_005_RENEWAL_FAILED.code, reason_code: 'db_error', message: err instanceof Error ? err.message : INF_DATA_005_RENEWAL_FAILED.userMessage, retryable: true })
  }
}

export async function PUT(req: NextRequest) {
  const body = await req.json()

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return infErrorResponse(INF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.influencers')) return infErrorResponse(INF_AUTH_002_FORBIDDEN, 403)
  if (!canWrite(auth)) return infErrorResponse(INF_AUTH_003_WRITE_DENIED, 403)
  if (!body.id) return infErrorResponse(INF_INPUT_002_INVALID_BODY, 400)

  const hash = serverContentHash({ id: body.id, fee_type: body.fee_type, monthly_fee: body.monthly_fee, commission_pct: body.commission_pct })
  const receipt = await checkReceipt(auth.workspaceId, 'influencers', 'update_renewal', hash)
  if (receipt.isReplay) {
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_REPLAYED, { workspace_id: auth.workspaceId, data: { operation_id: receipt.operation_id, action: 'update_renewal' } })
    return mutationOk(receipt.operation_id, receipt.response_data, { replay: true })
  }

  const opId = resolveOperationId(body, 'influencers', 'update_renewal')
  logInfluencer(INF_MUTATION_EVENTS.MUTATION_STARTED, { workspace_id: auth.workspaceId, data: { operation_id: opId, action: 'update_renewal', id: body.id } })

  try {
    const { result: renewal, duration_ms } = await withTiming(() => updateRenewal(body.id, auth.workspaceId, body))
    const responseData = { renewal }
    await recordReceipt(auth.workspaceId, 'influencers', 'update_renewal', opId, hash, responseData)
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_SUCCEEDED, { workspace_id: auth.workspaceId, data: { operation_id: opId } })
    logInfluencer(INF_EVENTS.INFLUENCER_RENEWAL_UPDATED, { workspace_id: auth.workspaceId, duration_ms })
    return mutationOk(opId, responseData)
  } catch (err) {
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_FAILED, { workspace_id: auth.workspaceId, message: String(err), data: { operation_id: opId } })
    return mutationFail(opId, 500, { code: INF_DATA_005_RENEWAL_FAILED.code, reason_code: 'db_error', message: err instanceof Error ? err.message : INF_DATA_005_RENEWAL_FAILED.userMessage, retryable: true })
  }
}
