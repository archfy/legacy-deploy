import { logInfluencer } from '@/lib/influencers/observability'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { previewCoupon } from '@/lib/influencers/orders'
import { withTiming } from '@/lib/influencers/observability'
import { infErrorResponse, INF_AUTH_001_UNAUTHORIZED, INF_AUTH_002_FORBIDDEN, INF_INPUT_003_MISSING_COUPON } from '@/lib/influencers/errors'

export async function GET(req: NextRequest) {
  logInfluencer('influencers_preview_get_called', {})
  const sp = req.nextUrl.searchParams
  const workspace_id = sp.get('workspace_id')
  const coupon_code = sp.get('coupon_code')

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return infErrorResponse(INF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.influencers')) return infErrorResponse(INF_AUTH_002_FORBIDDEN, 403)
  if (!coupon_code) return infErrorResponse(INF_INPUT_003_MISSING_COUPON, 400)

  const { result } = await withTiming(() => previewCoupon(auth.workspaceId, coupon_code))
  return NextResponse.json(result)
}
