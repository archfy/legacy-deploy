import { logSocial } from '@/lib/social-listening/observability'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { socialErrorResponse, SL_AUTH_002_WORKSPACE_ACCESS, SL_INPUT_002_INVALID_BODY } from '@/lib/social-listening/errors'
import { commentsIngestSchema } from '@/lib/social-listening/contracts/schemas'
import { ingestComments } from '@/lib/social-listening/comments'

export async function POST(req: NextRequest) {
  logSocial('social_comments_ingest_post_called', {})
  const start = Date.now()
  const raw = await req.json().catch(() => null)
  const parsed = commentsIngestSchema.safeParse(raw)
  if (!parsed.success) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const result = await ingestComments(auth.workspaceId, body.mention_id ?? null, body.comments)
  return NextResponse.json({ ...result, duration_ms: Date.now() - start })
}
