import { NextRequest, NextResponse } from 'next/server'
import { parseBody, pipelineSchemas } from '@/lib/api-schemas'
import { verifyWorkspaceAccess, checkPermission, canWrite } from '@/lib/api-auth'
import { pipelineErrorResponse, PL_INPUT_001_MISSING_WS, PL_AUTH_001, PL_DATA_001, PL_DATA_002 } from '@/lib/pipeline/errors'
import { logPipeline, logPipelineTelemetry, withTiming } from '@/lib/pipeline/observability'
import { listCards, createPipelineCard } from '@/lib/pipeline/cards'

export async function GET(req: NextRequest) {
  const ws = req.nextUrl.searchParams.get('workspace_id')
  const boardId = req.nextUrl.searchParams.get('board_id')
  if (!ws || !boardId) return pipelineErrorResponse(PL_INPUT_001_MISSING_WS, 400)
  const auth = await verifyWorkspaceAccess(ws)
  if ('error' in auth) return pipelineErrorResponse(PL_AUTH_001, auth.status)
  if (!checkPermission(auth, 'pipeline')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const stage = req.nextUrl.searchParams.get('stage') ?? undefined
  const { result, duration_ms } = await withTiming(() => listCards(boardId, stage))
  if (result.error) return pipelineErrorResponse(PL_DATA_001, 500)

  // Emit board telemetry
  const stagesPopulated = new Set(result.cards.map(c => c.stage)).size
  logPipelineTelemetry({
    workspace_id: auth.workspaceId, board_id: boardId,
    board_scope: req.nextUrl.searchParams.get('scope') ?? 'unknown',
    cards_loaded: result.cards.length, stages_populated: stagesPopulated,
    enrichments_called: 0, duration_ms })

  return NextResponse.json({ cards: result.cards })
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, pipelineSchemas.cardCreate)
  if (parsed.error) return parsed.error
  const body = parsed.data
  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return pipelineErrorResponse(PL_AUTH_001, auth.status)
  if (!checkPermission(auth, 'pipeline')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (!canWrite(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { result, duration_ms } = await withTiming(() => createPipelineCard(body as never))
  logPipeline('api_cards_post', { workspace_id: auth.workspaceId, duration_ms })
  if (result.error) return pipelineErrorResponse(PL_DATA_002, 500)
  return NextResponse.json({ card: result.card }, { status: 201 })
}
