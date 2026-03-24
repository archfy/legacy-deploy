import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'
import { socialErrorResponse, SL_INPUT_001_MISSING_WORKSPACE, SL_AUTH_002_WORKSPACE_ACCESS, SL_DATA_001_FETCH_FAILED } from '@/lib/social-listening/errors'
import { logSocial, withTiming } from '@/lib/social-listening/observability'
import * as db from '@/lib/social-listening/db'


export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const workspace_id = sp.get('workspace_id')
  if (!workspace_id) return socialErrorResponse(SL_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const params = {
    limit: Math.min(parseInt(sp.get('limit') ?? '30'), 50),
    offset: parseInt(sp.get('offset') ?? '0'),
    mention_type: sp.get('mention_type') ?? undefined,
    sentiment: sp.get('sentiment') ?? undefined,
    status: sp.get('status') ?? undefined,
  }

  const { result, duration_ms } = await withTiming(() => db.fetchMentions(auth.workspaceId, params))
  const { data, error, count } = result as { data: unknown[] | null; error: unknown; count: number | null }

  if (error) return socialErrorResponse(SL_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(error) })

  logSocial('mentions_list', { workspace_id: auth.workspaceId, duration_ms, data: { count: data?.length ?? 0, total: count } })
  return NextResponse.json({
    mentions: data ?? [],
    total: count ?? 0,
    has_next: (data?.length ?? 0) >= params.limit,
  })
}
