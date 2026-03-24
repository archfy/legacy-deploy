import { parseBody, b3Schemas } from '@/lib/api-schemas'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission, canWrite } from '@/lib/api-auth'
import { listSequences, replaceSequences, updateSequence } from '@/lib/influencers/sequences'
import { logInfluencer, INF_EVENTS, INF_MUTATION_EVENTS, withTiming } from '@/lib/influencers/observability'
import { infErrorResponse, INF_AUTH_001_UNAUTHORIZED, INF_AUTH_002_FORBIDDEN, INF_AUTH_003_WRITE_DENIED, INF_INPUT_002_INVALID_BODY, INF_DATA_015_SEQUENCE_REPLACE_FAILED, INF_DATA_016_SEQUENCE_UPDATE_FAILED } from '@/lib/influencers/errors'
import { resolveOperationId, mutationOk, mutationFail } from '@/lib/shared/mutation-response'
import { checkReceipt, recordReceipt, serverContentHash } from '@/lib/shared/mutation-receipts'

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const workspace_id = sp.get('workspace_id')
  const influencer_id = sp.get('influencer_id')

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return infErrorResponse(INF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.influencers')) return infErrorResponse(INF_AUTH_002_FORBIDDEN, 403)
  if (!influencer_id) return infErrorResponse(INF_INPUT_002_INVALID_BODY, 400)

  const { result: sequences, duration_ms } = await withTiming(() => listSequences(auth.workspaceId, influencer_id))
  logInfluencer('inf_sequences_listed', { workspace_id: auth.workspaceId, duration_ms })
  return NextResponse.json({ sequences })
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, b3Schemas.sequenceReplace)
  if (parsed.error) return parsed.error
  const { workspace_id, influencer_id, sequences } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return infErrorResponse(INF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.influencers')) return infErrorResponse(INF_AUTH_002_FORBIDDEN, 403)
  if (!canWrite(auth)) return infErrorResponse(INF_AUTH_003_WRITE_DENIED, 403)
  if (!influencer_id || !sequences) return infErrorResponse(INF_INPUT_002_INVALID_BODY, 400)

  const hash = serverContentHash({ influencer_id, count: sequences.length, first: sequences[0] })
  const receipt = await checkReceipt(auth.workspaceId, 'influencers', 'replace_sequences', hash)
  if (receipt.isReplay) {
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_REPLAYED, { workspace_id: auth.workspaceId, data: { operation_id: receipt.operation_id, action: 'replace_sequences' } })
    return mutationOk(receipt.operation_id, receipt.response_data, { replay: true })
  }

  const opId = resolveOperationId(parsed.data as Record<string, unknown>, 'influencers', 'replace_sequences')
  logInfluencer(INF_MUTATION_EVENTS.MUTATION_STARTED, { workspace_id: auth.workspaceId, data: { operation_id: opId, action: 'replace_sequences', influencer_id } })

  try {
    const { result, duration_ms } = await withTiming(() => replaceSequences(auth.workspaceId, influencer_id, sequences))
    const responseData = { sequences: result }
    await recordReceipt(auth.workspaceId, 'influencers', 'replace_sequences', opId, hash, responseData)
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_SUCCEEDED, { workspace_id: auth.workspaceId, data: { operation_id: opId } })
    logInfluencer(INF_EVENTS.INFLUENCER_SEQUENCE_UPDATED, { workspace_id: auth.workspaceId, duration_ms, data: { influencer_id, count: sequences.length } })
    return mutationOk(opId, responseData)
  } catch (err) {
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_FAILED, { workspace_id: auth.workspaceId, message: String(err), data: { operation_id: opId } })
    return mutationFail(opId, 500, { code: INF_DATA_015_SEQUENCE_REPLACE_FAILED.code, reason_code: 'db_error', message: err instanceof Error ? err.message : INF_DATA_015_SEQUENCE_REPLACE_FAILED.userMessage, retryable: INF_DATA_015_SEQUENCE_REPLACE_FAILED.retryable })
  }
}

export async function PATCH(req: NextRequest) {
  const body = await req.json()

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return infErrorResponse(INF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.influencers')) return infErrorResponse(INF_AUTH_002_FORBIDDEN, 403)
  if (!canWrite(auth)) return infErrorResponse(INF_AUTH_003_WRITE_DENIED, 403)
  if (!body.id) return infErrorResponse(INF_INPUT_002_INVALID_BODY, 400)

  const hash = serverContentHash({ id: body.id, status: body.status, content_type: body.content_type })
  const receipt = await checkReceipt(auth.workspaceId, 'influencers', 'update_sequence', hash)
  if (receipt.isReplay) {
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_REPLAYED, { workspace_id: auth.workspaceId, data: { operation_id: receipt.operation_id, action: 'update_sequence' } })
    return mutationOk(receipt.operation_id, receipt.response_data, { replay: true })
  }

  const opId = resolveOperationId(body, 'influencers', 'update_sequence')
  logInfluencer(INF_MUTATION_EVENTS.MUTATION_STARTED, { workspace_id: auth.workspaceId, data: { operation_id: opId, action: 'update_sequence', id: body.id } })

  try {
    const { result: seq, duration_ms } = await withTiming(() => updateSequence(body.id, auth.workspaceId, body))
    const responseData = { sequence: seq }
    await recordReceipt(auth.workspaceId, 'influencers', 'update_sequence', opId, hash, responseData)
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_SUCCEEDED, { workspace_id: auth.workspaceId, data: { operation_id: opId } })
    logInfluencer(INF_EVENTS.INFLUENCER_SEQUENCE_UPDATED, { workspace_id: auth.workspaceId, duration_ms })
    return mutationOk(opId, responseData)
  } catch (err) {
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_FAILED, { workspace_id: auth.workspaceId, message: String(err), data: { operation_id: opId } })
    return mutationFail(opId, 500, { code: INF_DATA_016_SEQUENCE_UPDATE_FAILED.code, reason_code: 'db_error', message: err instanceof Error ? err.message : INF_DATA_016_SEQUENCE_UPDATE_FAILED.userMessage, retryable: INF_DATA_016_SEQUENCE_UPDATE_FAILED.retryable })
  }
}
