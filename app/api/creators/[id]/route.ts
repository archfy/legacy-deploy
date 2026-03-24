import { logCreator } from '@/lib/creators/observability'
import { NextRequest, NextResponse } from 'next/server'
import { updateCreatorSchema } from '@/lib/creators/contracts'
import { verifyWorkspaceAccess, canWrite, checkPermission } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'
import { creatorErrorResponse, CI_INPUT_001_MISSING_WORKSPACE, CI_AUTH_001_WORKSPACE_ACCESS, CI_INPUT_004_NOT_FOUND, CI_DATA_001_FETCH_FAILED } from '@/lib/creators/errors'
import { getCreatorDetail, updateCreatorProfile } from '@/lib/creators/profile'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  logCreator('creators_id_get_called', {})
  const { id } = await params
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  if (!workspace_id) return creatorErrorResponse(CI_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return creatorErrorResponse(CI_AUTH_001_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'creator_intelligence')) return NextResponse.json({ error: 'Sem permissão para Creator Intelligence' }, { status: 403 })

  const { creator, error } = await getCreatorDetail(id, auth.workspaceId)
  if (error === 'not_found' || !creator) return creatorErrorResponse(CI_INPUT_004_NOT_FOUND, 404)
  if (error) return creatorErrorResponse(CI_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(error) })

  return NextResponse.json({ creator })
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  logCreator('creators_id_patch_called', {})
  const { id } = await params
  const raw = await req.json().catch(() => null)
  const parsed = updateCreatorSchema.safeParse(raw)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  const body = { ...parsed.data, workspace_id: (raw as Record<string, unknown>)?.workspace_id as string }
  if (!body?.workspace_id) return creatorErrorResponse(CI_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return creatorErrorResponse(CI_AUTH_001_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'creator_intelligence')) return NextResponse.json({ error: 'Sem permissão para Creator Intelligence' }, { status: 403 })
  if (!canWrite(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { creator, error } = await updateCreatorProfile(id, auth.workspaceId, body)
  if (error) return creatorErrorResponse(CI_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(error) })

  return NextResponse.json({ creator })
}
