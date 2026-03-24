import { logCreator } from '@/lib/creators/observability'
import { NextRequest, NextResponse } from 'next/server'
import { computeMatchSchema } from '@/lib/creators/contracts'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'
import { creatorErrorResponse, CI_INPUT_001_MISSING_WORKSPACE, CI_AUTH_001_WORKSPACE_ACCESS, CI_DATA_001_FETCH_FAILED, CI_DATA_003_COMPUTE_FAILED, CI_INPUT_002_INVALID_BODY } from '@/lib/creators/errors'
import { getMatches, computeMatches } from '@/lib/creators/matching'

/** GET — fetch persisted matches for a brief */
export async function GET(req: NextRequest) {
  logCreator('creators_matches_get_called', {})
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  const brief_id = req.nextUrl.searchParams.get('brief_id')
  if (!workspace_id) return creatorErrorResponse(CI_INPUT_001_MISSING_WORKSPACE, 400)
  if (!brief_id) return creatorErrorResponse(CI_INPUT_002_INVALID_BODY, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return creatorErrorResponse(CI_AUTH_001_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'creator_intelligence')) return NextResponse.json({ error: 'Sem permissão para Creator Intelligence' }, { status: 403 })

  const { matches, error } = await getMatches(brief_id, auth.workspaceId)
  if (error) return creatorErrorResponse(CI_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(error) })

  return NextResponse.json({ matches })
}

/** POST — recompute matches for a brief */
export async function POST(req: NextRequest) {
  logCreator('creators_matches_post_called', {})
  const raw = await req.json().catch(() => null)
  const parsed = computeMatchSchema.safeParse(raw)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return creatorErrorResponse(CI_AUTH_001_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'creator_intelligence')) return NextResponse.json({ error: 'Sem permissão para Creator Intelligence' }, { status: 403 })

  const { matches, error } = await computeMatches(body.brief_id, auth.workspaceId)
  if (error) return creatorErrorResponse(CI_DATA_003_COMPUTE_FAILED, 500, { detail: safeErrorMessage(error) })

  return NextResponse.json({ matches })
}
