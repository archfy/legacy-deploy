import { logCreator } from '@/lib/creators/observability'
import { NextRequest, NextResponse } from 'next/server'
import { createBriefSchema } from '@/lib/creators/contracts'
import { verifyWorkspaceAccess, canWrite, checkPermission } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'
import { creatorErrorResponse, CI_INPUT_001_MISSING_WORKSPACE, CI_AUTH_001_WORKSPACE_ACCESS, CI_DATA_001_FETCH_FAILED, CI_DATA_002_SAVE_FAILED, CI_INPUT_005_BRIEF_NOT_FOUND, CI_INPUT_002_INVALID_BODY } from '@/lib/creators/errors'
import { listBriefs, createCampaignBrief, updateCampaignBrief } from '@/lib/creators/campaign-brief'

export async function GET(req: NextRequest) {
  logCreator('creators_briefs_get_called', {})
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  if (!workspace_id) return creatorErrorResponse(CI_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return creatorErrorResponse(CI_AUTH_001_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'creator_intelligence')) return NextResponse.json({ error: 'Sem permissão para Creator Intelligence' }, { status: 403 })

  const status = req.nextUrl.searchParams.get('status') ?? undefined
  const { briefs, error } = await listBriefs(auth.workspaceId, status)
  if (error) return creatorErrorResponse(CI_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(error) })

  return NextResponse.json({ briefs })
}

export async function POST(req: NextRequest) {
  logCreator('creators_briefs_post_called', {})
  const raw = await req.json().catch(() => null)
  const parsed = createBriefSchema.safeParse(raw)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return creatorErrorResponse(CI_AUTH_001_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'creator_intelligence')) return NextResponse.json({ error: 'Sem permissão para Creator Intelligence' }, { status: 403 })
  if (!canWrite(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { brief, error } = await createCampaignBrief(auth.workspaceId, body)
  if (error) return creatorErrorResponse(CI_DATA_002_SAVE_FAILED, 500, { detail: safeErrorMessage(error) })

  return NextResponse.json({ brief }, { status: 201 })
}

export async function PATCH(req: NextRequest) {
  logCreator('creators_briefs_patch_called', {})
  const body = await req.json().catch(() => null)
  if (!body?.workspace_id || !body?.id) return creatorErrorResponse(CI_INPUT_002_INVALID_BODY, 400)

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return creatorErrorResponse(CI_AUTH_001_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'creator_intelligence')) return NextResponse.json({ error: 'Sem permissão para Creator Intelligence' }, { status: 403 })
  if (!canWrite(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { brief, error } = await updateCampaignBrief(body.id, auth.workspaceId, body)
  if (!brief && !error) return creatorErrorResponse(CI_INPUT_005_BRIEF_NOT_FOUND, 404)
  if (error) return creatorErrorResponse(CI_DATA_002_SAVE_FAILED, 500, { detail: safeErrorMessage(error) })

  return NextResponse.json({ brief })
}
