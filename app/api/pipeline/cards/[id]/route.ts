import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { pipelineErrorResponse, PL_INPUT_001_MISSING_WS, PL_AUTH_001, PL_INPUT_003_NOT_FOUND, PL_DATA_001 } from '@/lib/pipeline/errors'
import { logPipeline, withTiming } from '@/lib/pipeline/observability'
import { getCardDetail } from '@/lib/pipeline/card-detail'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ws = req.nextUrl.searchParams.get('workspace_id')
  if (!ws) return pipelineErrorResponse(PL_INPUT_001_MISSING_WS, 400)
  const auth = await verifyWorkspaceAccess(ws)
  if ('error' in auth) return pipelineErrorResponse(PL_AUTH_001, auth.status)
  if (!checkPermission(auth, 'pipeline')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { result, duration_ms } = await withTiming(() => getCardDetail(id, auth.workspaceId))
  logPipeline('api_card_detail', { workspace_id: auth.workspaceId, duration_ms, data: { card_id: id } })
  if (result.error === 'not_found') return pipelineErrorResponse(PL_INPUT_003_NOT_FOUND, 404)
  if (result.error) return pipelineErrorResponse(PL_DATA_001, 500)
  return NextResponse.json({ detail: result.detail })
}
