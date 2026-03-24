import { logCreator } from '@/lib/creators/observability'
import { NextRequest, NextResponse } from 'next/server'
import { upsertMediaKitSchema } from '@/lib/creators/contracts'
import { verifyWorkspaceAccess, canWrite, checkPermission } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'
import { creatorErrorResponse, CI_INPUT_001_MISSING_WORKSPACE, CI_AUTH_001_WORKSPACE_ACCESS, CI_DATA_001_FETCH_FAILED, CI_DATA_002_SAVE_FAILED } from '@/lib/creators/errors'
import { getMediaKit, saveMediaKit, generateMediaKit } from '@/lib/creators/media-kit'

/** GET — current media kit */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  logCreator('creators_id_media_kit_get_called', {})
  const { id } = await params
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  if (!workspace_id) return creatorErrorResponse(CI_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return creatorErrorResponse(CI_AUTH_001_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'creator_intelligence')) return NextResponse.json({ error: 'Sem permissão para Creator Intelligence' }, { status: 403 })

  const { kit, error } = await getMediaKit(id)
  if (error) return creatorErrorResponse(CI_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(error) })

  return NextResponse.json({ media_kit: kit })
}

/** PUT — create/update media kit */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  logCreator('creators_id_media_kit_put_called', {})
  const { id } = await params
  const raw = await req.json().catch(() => null)
  const parsed = upsertMediaKitSchema.safeParse(raw)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  const body = { ...parsed.data, workspace_id: (raw as Record<string, unknown>)?.workspace_id as string, auto_generate: (raw as Record<string, unknown>)?.auto_generate as boolean | undefined }
  if (!body?.workspace_id) return creatorErrorResponse(CI_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return creatorErrorResponse(CI_AUTH_001_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'creator_intelligence')) return NextResponse.json({ error: 'Sem permissão para Creator Intelligence' }, { status: 403 })
  if (!canWrite(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // If body has auto_generate flag, generate from platform profiles
  if (body.auto_generate) {
    const { kit, error } = await generateMediaKit(id, auth.workspaceId)
    if (error) return creatorErrorResponse(CI_DATA_002_SAVE_FAILED, 500, { detail: safeErrorMessage(error) })
    return NextResponse.json({ media_kit: kit })
  }

  const { kit, error } = await saveMediaKit(id, auth.workspaceId, body as Record<string, unknown>)
  if (error) return creatorErrorResponse(CI_DATA_002_SAVE_FAILED, 500, { detail: safeErrorMessage(error) })

  return NextResponse.json({ media_kit: kit })
}
