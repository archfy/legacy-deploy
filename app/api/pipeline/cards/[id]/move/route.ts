import { NextRequest, NextResponse } from 'next/server'
import { parseBody, pipelineSchemas } from '@/lib/api-schemas'
import { verifyWorkspaceAccess, checkPermission, canWrite } from '@/lib/api-auth'
import { pipelineErrorResponse, PL_AUTH_001, PL_INPUT_003_NOT_FOUND, PL_INPUT_004_INVALID_TRANSITION, PL_DATA_002 } from '@/lib/pipeline/errors'
import { logPipeline, withTiming } from '@/lib/pipeline/observability'
import { moveCard } from '@/lib/pipeline/workflow'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const parsed = await parseBody(req, pipelineSchemas.cardMove)
  if (parsed.error) return parsed.error
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return pipelineErrorResponse(PL_AUTH_001, auth.status)
  if (!checkPermission(auth, 'pipeline')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (!canWrite(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { result, duration_ms } = await withTiming(() => moveCard(id, auth.workspaceId, body.to_stage as Parameters<typeof moveCard>[2], body.actor_id))
  logPipeline('api_card_move', { workspace_id: auth.workspaceId, duration_ms, data: { card_id: id, to: body.to_stage } })
  if (result.error === 'card_not_found') return pipelineErrorResponse(PL_INPUT_003_NOT_FOUND, 404)
  if (result.error === 'invalid_transition') return pipelineErrorResponse(PL_INPUT_004_INVALID_TRANSITION, 400)
  if (result.error) return pipelineErrorResponse(PL_DATA_002, 500)
  return NextResponse.json({ card: result.card })
}
