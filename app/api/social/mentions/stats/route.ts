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

  const period = sp.get('period') ?? '30d'
  const now = new Date()
  const daysMap: Record<string, number> = { '7d': 7, '30d': 30, '3m': 90 }
  const days = daysMap[period] ?? 30
  const dateFrom = new Date(now.getTime() - days * 86400000).toISOString()
  const dateTo = now.toISOString()

  const { result, duration_ms } = await withTiming(() => db.fetchMentionStats(auth.workspaceId, dateFrom, dateTo))
  const { data, error } = result as { data: Record<string, unknown> | null; error: unknown }

  if (error) return socialErrorResponse(SL_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(error) })

  logSocial('mention_stats', { workspace_id: auth.workspaceId, duration_ms, data: { period, total: data?.total ?? 0 } })
  return NextResponse.json({ ...data, period })
}
