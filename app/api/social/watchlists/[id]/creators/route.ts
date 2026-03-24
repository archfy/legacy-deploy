import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { socialSchemas } from '@/lib/api-schemas'
import { socialErrorResponse, SL_INPUT_001_MISSING_WORKSPACE, SL_INPUT_002_INVALID_BODY, SL_AUTH_002_WORKSPACE_ACCESS, SL_DATA_002_SAVE_FAILED } from '@/lib/social-listening/errors'
import * as items from '@/lib/social-listening/watchlist-items'
import { logSocial } from '@/lib/social-listening/observability'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  if (!workspace_id) return socialErrorResponse(SL_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data, error } = await items.listWatchCreators(id)
  if (error) return socialErrorResponse(SL_DATA_002_SAVE_FAILED, 500)
  logSocial('creators_list', { duration_ms: Date.now() - Date.now() })
  return NextResponse.json({ creators: data ?? [] })
}

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = socialSchemas.watchlistCreator.safeParse(raw)
  if (!parsed.success) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { creator, error } = await items.addWatchCreator(id, body.handle, body.platform, body.monitor_type)
  if (error) return socialErrorResponse(SL_DATA_002_SAVE_FAILED, 500)
  return NextResponse.json({ creator })
}

export async function DELETE(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = socialSchemas.workspaceDelete.safeParse(raw)
  if (!parsed.success || !raw?.creator_id) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)

  const auth = await verifyWorkspaceAccess(parsed.data.workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  await items.removeWatchCreator(raw.creator_id)
  return NextResponse.json({ deleted: true })
}
