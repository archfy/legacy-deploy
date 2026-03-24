import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { fetchOrdersByCoupon } from '@/lib/influencers/orders'
import { logInfluencer, INF_EVENTS, withTiming } from '@/lib/influencers/observability'
import { infErrorResponse, INF_AUTH_001_UNAUTHORIZED, INF_AUTH_002_FORBIDDEN, INF_INPUT_003_MISSING_COUPON, INF_DATA_002_ORDERS_FAILED } from '@/lib/influencers/errors'

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const workspace_id = sp.get('workspace_id')
  const coupon_code = sp.get('coupon_code')

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return infErrorResponse(INF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.influencers')) return infErrorResponse(INF_AUTH_002_FORBIDDEN, 403)
  if (!coupon_code) return infErrorResponse(INF_INPUT_003_MISSING_COUPON, 400)

  try {
    const { result: orders, duration_ms } = await withTiming(() => fetchOrdersByCoupon(auth.workspaceId, coupon_code))
    logInfluencer(INF_EVENTS.INFLUENCER_ORDERS_LOADED, { workspace_id: auth.workspaceId, duration_ms })
    return NextResponse.json({ orders })
  } catch {
    return infErrorResponse(INF_DATA_002_ORDERS_FAILED, 500, { workspace_id: auth.workspaceId })
  }
}
