import { logCreator } from '@/lib/creators/observability'
import { NextRequest, NextResponse } from 'next/server'
import { createCreatorSchema } from '@/lib/creators/contracts'
import { verifyWorkspaceAccess, canWrite, checkPermission } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'
import { creatorErrorResponse, CI_INPUT_001_MISSING_WORKSPACE, CI_AUTH_001_WORKSPACE_ACCESS, CI_DATA_001_FETCH_FAILED, CI_INPUT_003_DUPLICATE } from '@/lib/creators/errors'
import { listCreators, createCreatorProfile } from '@/lib/creators/profile'

export async function GET(req: NextRequest) {
  logCreator('creators_get_called', {})
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  if (!workspace_id) return creatorErrorResponse(CI_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return creatorErrorResponse(CI_AUTH_001_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'creator_intelligence')) return NextResponse.json({ error: 'Sem permissão para Creator Intelligence' }, { status: 403 })

  const platform = req.nextUrl.searchParams.get('platform') ?? undefined
  const limit = Number(req.nextUrl.searchParams.get('limit') ?? '50')
  const offset = Number(req.nextUrl.searchParams.get('offset') ?? '0')

  const { creators, error } = await listCreators(auth.workspaceId, {
    is_active: true,
    platform,
    limit,
    offset })

  if (error) return creatorErrorResponse(CI_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(error) })
  return NextResponse.json({ creators })
}

export async function POST(req: NextRequest) {
  logCreator('creators_post_called', {})
  const raw = await req.json().catch(() => null)
  const parsed = createCreatorSchema.safeParse(raw)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return creatorErrorResponse(CI_AUTH_001_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'creator_intelligence')) return NextResponse.json({ error: 'Sem permissão para Creator Intelligence' }, { status: 403 })
  if (!canWrite(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { creator, error } = await createCreatorProfile(auth.workspaceId, body)
  if (error === 'duplicate') return creatorErrorResponse(CI_INPUT_003_DUPLICATE, 409)
  if (error) return creatorErrorResponse(CI_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(error) })

  return NextResponse.json({ creator }, { status: 201 })
}
