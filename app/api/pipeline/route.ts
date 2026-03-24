import { NextRequest, NextResponse } from 'next/server'
import { parseBody, pipelineSchemas } from '@/lib/api-schemas'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { pipelineErrorResponse, PL_INPUT_001_MISSING_WS, PL_AUTH_001, PL_DATA_001 } from '@/lib/pipeline/errors'
import { logPipeline, withTiming } from '@/lib/pipeline/observability'
import { listBoards, getOrCreateBoard } from '@/lib/pipeline/board'

export async function GET(req: NextRequest) {
  const ws = req.nextUrl.searchParams.get('workspace_id')
  if (!ws) return pipelineErrorResponse(PL_INPUT_001_MISSING_WS, 400)
  const auth = await verifyWorkspaceAccess(ws)
  if ('error' in auth) return pipelineErrorResponse(PL_AUTH_001, auth.status)
  if (!checkPermission(auth, 'pipeline')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { result, duration_ms } = await withTiming(() => listBoards(auth.workspaceId))
  logPipeline('api_pipeline_get', { workspace_id: auth.workspaceId, duration_ms })
  if (result.error) return pipelineErrorResponse(PL_DATA_001, 500)
  return NextResponse.json({ boards: result.boards })
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, pipelineSchemas.pipelineCreate)
  if (parsed.error) return parsed.error
  const body = parsed.data
  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return pipelineErrorResponse(PL_AUTH_001, auth.status)
  if (!checkPermission(auth, 'pipeline')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { result, duration_ms } = await withTiming(() => getOrCreateBoard(auth.workspaceId, body.scope as Parameters<typeof getOrCreateBoard>[1], body.name))
  logPipeline('api_pipeline_post', { workspace_id: auth.workspaceId, duration_ms })
  if (result.error) return pipelineErrorResponse(PL_DATA_001, 500)
  return NextResponse.json({ board: result.board }, { status: 201 })
}
