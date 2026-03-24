import { NextRequest, NextResponse } from 'next/server'
import { parseBody, adsSchemas } from '@/lib/api-schemas'
import { verifyWorkspaceAccess, checkPermission, canWrite } from '@/lib/api-auth'
import { pipelineErrorResponse, PL_AUTH_001, PL_DATA_002 } from '@/lib/pipeline/errors'
import { logPipeline, withTiming } from '@/lib/pipeline/observability'
import { linkAdUsage, unlinkAdUsage } from '@/lib/ads-usage/flags'

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, adsSchemas.linkAd)
  if (parsed.error) return parsed.error
  const body = parsed.data
  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return pipelineErrorResponse(PL_AUTH_001, auth.status)
  if (!checkPermission(auth, 'pipeline')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (!canWrite(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { result, duration_ms } = await withTiming(() => linkAdUsage(auth.workspaceId, body))
  logPipeline('api_ad_link', { workspace_id: auth.workspaceId, duration_ms })
  if (result.error) return pipelineErrorResponse(PL_DATA_002, 500)
  return NextResponse.json({ flag: result.flag }, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const parsed = await parseBody(req, adsSchemas.unlinkAd)
  if (parsed.error) return parsed.error
  const body = parsed.data
  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return pipelineErrorResponse(PL_AUTH_001, auth.status)
  if (!checkPermission(auth, 'pipeline')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (!canWrite(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { result, duration_ms } = await withTiming(() => unlinkAdUsage(body.id, auth.workspaceId))
  logPipeline('api_ad_unlink', { workspace_id: auth.workspaceId, duration_ms })
  if (result.error) return pipelineErrorResponse(PL_DATA_002, 500)
  return NextResponse.json({ deleted: true })
}
