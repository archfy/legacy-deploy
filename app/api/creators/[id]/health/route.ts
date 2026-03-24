import { logCreator } from '@/lib/creators/observability'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'
import { creatorSchemas } from '@/lib/api-schemas'
import { creatorErrorResponse, CI_INPUT_001_MISSING_WORKSPACE, CI_AUTH_001_WORKSPACE_ACCESS, CI_DATA_001_FETCH_FAILED, CI_INPUT_004_NOT_FOUND, CI_DATA_003_COMPUTE_FAILED } from '@/lib/creators/errors'
import { getLatestHealth, computeHealthScore } from '@/lib/creators/health'
import { getCreatorDetail } from '@/lib/creators/profile'

/** GET — latest health score (no recomputation) */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  logCreator('creators_id_health_get_called', {})
  const { id } = await params
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  if (!workspace_id) return creatorErrorResponse(CI_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return creatorErrorResponse(CI_AUTH_001_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'creator_intelligence')) return NextResponse.json({ error: 'Sem permissão para Creator Intelligence' }, { status: 403 })

  const { score, error } = await getLatestHealth(id, auth.workspaceId)
  if (error) return creatorErrorResponse(CI_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(error) })

  return NextResponse.json({ health: score })
}

/** POST — recompute health score from social signals */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  logCreator('creators_id_health_post_called', {})
  const { id } = await params
  const raw = await req.json().catch(() => null)
  const parsed = creatorSchemas.creatorHealth.safeParse(raw)
  if (!parsed.success) return creatorErrorResponse(CI_INPUT_001_MISSING_WORKSPACE, 400)
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return creatorErrorResponse(CI_AUTH_001_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'creator_intelligence')) return NextResponse.json({ error: 'Sem permissão para Creator Intelligence' }, { status: 403 })

  // Need the creator handle to query social signals
  const { creator, error: cErr } = await getCreatorDetail(id, auth.workspaceId)
  if (!creator) return creatorErrorResponse(CI_INPUT_004_NOT_FOUND, 404)
  if (cErr) return creatorErrorResponse(CI_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(cErr) })

  const { score, error } = await computeHealthScore(id, auth.workspaceId, creator.primary_handle)
  if (error) return creatorErrorResponse(CI_DATA_003_COMPUTE_FAILED, 500, { detail: safeErrorMessage(error) })

  return NextResponse.json({ health: score })
}
