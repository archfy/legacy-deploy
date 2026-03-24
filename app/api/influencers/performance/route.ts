import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { computeAllPerformance } from '@/lib/influencers/db'
import { logInfluencer, INF_EVENTS, withTiming } from '@/lib/influencers/observability'
import { infErrorResponse, INF_AUTH_001_UNAUTHORIZED, INF_AUTH_002_FORBIDDEN, INF_INPUT_005_MISSING_DATES, INF_DATA_001_PERFORMANCE_FAILED } from '@/lib/influencers/errors'

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const workspace_id = sp.get('workspace_id')
  const date_from = sp.get('date_from')
  const date_to = sp.get('date_to')
  const include_inactive = sp.get('include_inactive') === 'true'
  const compare = sp.get('compare') === 'true'

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return infErrorResponse(INF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.influencers')) return infErrorResponse(INF_AUTH_002_FORBIDDEN, 403)
  if (!date_from || !date_to) return infErrorResponse(INF_INPUT_005_MISSING_DATES, 400)

  try {
    const { result: performance, duration_ms } = await withTiming(() =>
      computeAllPerformance({ workspaceId: auth.workspaceId, dateFrom: date_from, dateTo: date_to, includeInactive: include_inactive, compare }))

    logInfluencer(INF_EVENTS.INFLUENCER_PERFORMANCE_COMPUTED, { workspace_id: auth.workspaceId, duration_ms, data: { count: performance.length } })
    return NextResponse.json({ performance })
  } catch {
    return infErrorResponse(INF_DATA_001_PERFORMANCE_FAILED, 500, { workspace_id: auth.workspaceId })
  }
}
