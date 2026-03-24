import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { resolveGa4Access, fetchInfluencersWithUtm, fetchGa4Attribution, mapAttributionToInfluencers } from '@/lib/influencers/attribution'
import { logInfluencer, withTiming, INF_DEP_EVENTS } from '@/lib/influencers/observability'
import { infErrorResponse, infEnvelopeResponse, INF_AUTH_001_UNAUTHORIZED, INF_AUTH_002_FORBIDDEN, INF_INPUT_005_MISSING_DATES, INF_DATA_004_GA4_FAILED, INF_DATA_006_GA4_NOT_CONFIGURED, INF_DATA_007_GA4_PERMISSION, INF_DATA_008_GA4_PROVIDER } from '@/lib/influencers/errors'

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const workspace_id = sp.get('workspace_id')
  const date_from = sp.get('date_from') ?? ''
  const date_to = sp.get('date_to') ?? ''

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return infErrorResponse(INF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.influencers')) return infErrorResponse(INF_AUTH_002_FORBIDDEN, 403)
  if (!date_from || !date_to) return infErrorResponse(INF_INPUT_005_MISSING_DATES, 400)

  // Dependency gating: resolve GA4 access
  const ga4 = await resolveGa4Access(auth.workspaceId)

  if (!ga4 || !ga4.propertyId) {
    logInfluencer(INF_DEP_EVENTS.DEPENDENCY_UNAVAILABLE, { workspace_id: auth.workspaceId, data: { dependency: 'ga4_attribution', reason: 'not_configured' } })
    return infEnvelopeResponse(INF_DATA_006_GA4_NOT_CONFIGURED, 404, 'ga4_not_configured', { dependency: 'ga4_attribution', degraded: true })
  }

  if (!ga4.accessToken) {
    logInfluencer(INF_DEP_EVENTS.DEPENDENCY_UNAVAILABLE, { workspace_id: auth.workspaceId, data: { dependency: 'ga4_attribution', reason: 'unauthorized' } })
    return infEnvelopeResponse(INF_DATA_007_GA4_PERMISSION, 403, 'ga4_permission_denied', { dependency: 'ga4_attribution' })
  }

  const { accessToken, propertyId } = ga4 as { accessToken: string; propertyId: string }

  const influencers = await fetchInfluencersWithUtm(auth.workspaceId)
  if (influencers.length === 0) return NextResponse.json({ attribution: [], ok: true })

  const sources = [...new Set(influencers.map(i => i.utm_source).filter((s): s is string => !!s))]

  try {
    const { result: sourceMap, duration_ms } = await withTiming(() => fetchGa4Attribution(accessToken, propertyId, sources, date_from, date_to))
    logInfluencer('inf_ga4_attribution', { workspace_id: auth.workspaceId, duration_ms })
    return NextResponse.json({ attribution: mapAttributionToInfluencers(influencers, sourceMap), ok: true })
  } catch {
    logInfluencer(INF_DEP_EVENTS.DEPENDENCY_UNAVAILABLE, { workspace_id: auth.workspaceId, data: { dependency: 'ga4_attribution', reason: 'provider_unavailable', code: INF_DATA_004_GA4_FAILED.code } })
    return infEnvelopeResponse(INF_DATA_008_GA4_PROVIDER, 502, 'ga4_provider_unavailable', { dependency: 'ga4_attribution', degraded: true })
  }
}
