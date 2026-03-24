import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'
import { createWatchlistSchema } from '@/lib/social-listening/contracts/schemas'
import { socialErrorResponse, SL_INPUT_001_MISSING_WORKSPACE, SL_AUTH_002_WORKSPACE_ACCESS, SL_DATA_001_FETCH_FAILED, SL_DATA_002_SAVE_FAILED, SL_INPUT_003_DUPLICATE_NAME, SL_INPUT_002_INVALID_BODY } from '@/lib/social-listening/errors'
import { logSocial, withTiming } from '@/lib/social-listening/observability'
import * as db from '@/lib/social-listening/db'

export async function GET(req: NextRequest) {
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  if (!workspace_id) return socialErrorResponse(SL_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { result, duration_ms } = await withTiming(() => db.fetchWatchlists(auth.workspaceId))
  const { data, error } = result as { data: Array<Record<string, unknown>> | null; error: unknown }

  if (error) return socialErrorResponse(SL_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(error) })

  // Enrich with keyword/creator counts
  const watchlists = []
  for (const wl of data ?? []) {
    const wlId = wl.id as string
    const { data: kws } = await db.fetchWatchKeywords(wlId)
    const { data: crs } = await db.fetchWatchCreators(wlId)
    watchlists.push({
      ...wl,
      keyword_count: kws?.length ?? 0,
      creator_count: crs?.length ?? 0,
      keywords: (kws ?? []).slice(0, 10),
      creators: (crs ?? []).slice(0, 10) })
  }

  logSocial('watchlists_list', { workspace_id: auth.workspaceId, duration_ms, data: { count: watchlists.length } })
  return NextResponse.json({ watchlists })
}

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = createWatchlistSchema.safeParse(raw)
  if (!parsed.success) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data, error } = await db.createWatchlist(auth.workspaceId, body.name, body.description)
  if (error) {
    const msg = safeErrorMessage(error)
    if (msg.includes('unique') || msg.includes('duplicate')) {
      return socialErrorResponse(SL_INPUT_003_DUPLICATE_NAME, 409)
    }
    return socialErrorResponse(SL_DATA_002_SAVE_FAILED, 500)
  }

  logSocial('watchlist_created', { workspace_id: auth.workspaceId, data: { name: body.name } })
  return NextResponse.json({ watchlist: data })
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null)

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // Add/remove keywords
  if (body.action === 'add_keyword' && body.keyword) {
    const { data, error } = await db.addWatchKeyword(body.id, body.keyword, body.match_type)
    if (error) return socialErrorResponse(SL_DATA_002_SAVE_FAILED, 500)
    return NextResponse.json({ keyword: data })
  }

  if (body.action === 'remove_keyword' && body.keyword_id) {
    await db.deleteWatchKeyword(body.keyword_id)
    return NextResponse.json({ deleted: true })
  }

  // Add/remove creators
  if (body.action === 'add_creator' && body.creator_username) {
    const { data, error } = await db.addWatchCreator(body.id, body.creator_username, body.platform, body.monitor_type)
    if (error) return socialErrorResponse(SL_DATA_002_SAVE_FAILED, 500)
    return NextResponse.json({ creator: data })
  }

  if (body.action === 'remove_creator' && body.creator_id) {
    await db.deleteWatchCreator(body.creator_id)
    return NextResponse.json({ deleted: true })
  }

  // Archive watchlist
  if (body.action === 'archive') {
    await db.updateWatchlistStatus(body.id, auth.workspaceId, 'archived')
    logSocial('watchlist_archived', { workspace_id: auth.workspaceId, data: { id: body.id } })
    return NextResponse.json({ archived: true })
  }

  return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
}
