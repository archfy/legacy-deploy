import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { pipelineErrorResponse, PL_INPUT_001_MISSING_WS, PL_AUTH_001, PL_DATA_001 } from '@/lib/pipeline/errors'
import { logPipeline, withTiming } from '@/lib/pipeline/observability'
import { listAdFlags } from '@/lib/ads-usage/flags'

export async function GET(req: NextRequest) {
  const ws = req.nextUrl.searchParams.get('workspace_id')
  if (!ws) return pipelineErrorResponse(PL_INPUT_001_MISSING_WS, 400)
  const auth = await verifyWorkspaceAccess(ws)
  if ('error' in auth) return pipelineErrorResponse(PL_AUTH_001, auth.status)
  if (!checkPermission(auth, 'pipeline')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const entityType = req.nextUrl.searchParams.get('entity_type') ?? undefined
  const { result, duration_ms } = await withTiming(() => listAdFlags(auth.workspaceId, entityType))
  logPipeline('api_ads_get', { workspace_id: auth.workspaceId, duration_ms })
  if (result.error) return pipelineErrorResponse(PL_DATA_001, 500)
  return NextResponse.json({ flags: result.flags })
}
