import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { socialSchemas } from '@/lib/api-schemas'
import { socialErrorResponse, SL_INPUT_001_MISSING_WORKSPACE, SL_INPUT_002_INVALID_BODY, SL_AUTH_002_WORKSPACE_ACCESS, SL_DATA_003_NOT_FOUND } from '@/lib/social-listening/errors'
import * as watchlists from '@/lib/social-listening/watchlists'
import { logSocial } from '@/lib/social-listening/observability'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, ctx: RouteContext) {
  const start = Date.now()
  const { id } = await ctx.params
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  if (!workspace_id) return socialErrorResponse(SL_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { watchlist, error } = await watchlists.getWatchlist(id, auth.workspaceId)
  if (error || !watchlist) return socialErrorResponse(SL_DATA_003_NOT_FOUND, 404)

  logSocial('watchlist_detail', { workspace_id, duration_ms: Date.now() - start })
  return NextResponse.json({ watchlist })
}

export async function PATCH(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = socialSchemas.watchlistUpdate.safeParse(raw)
  if (!parsed.success) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  await watchlists.updateWatchlist(id, auth.workspaceId, body)
  return NextResponse.json({ success: true })
}

export async function DELETE(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  if (!workspace_id) return socialErrorResponse(SL_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  await watchlists.archiveWatchlist(id, auth.workspaceId)
  return NextResponse.json({ archived: true })
}
