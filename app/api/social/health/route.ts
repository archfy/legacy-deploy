import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { socialErrorResponse, SL_INPUT_001_MISSING_WORKSPACE, SL_AUTH_002_WORKSPACE_ACCESS, SL_DATA_001_FETCH_FAILED } from '@/lib/social-listening/errors'
import { logSocial, withTiming } from '@/lib/social-listening/observability'
import { fetchActiveWatchlists, countMentionsSince } from '@/lib/social-listening/db'
import { computeSocialHealth } from '@/lib/social-listening/health-model'
import { evaluateOperationalAlerts } from '@/lib/social-listening/operational-alerts'

/**
 * GET /api/social/health?workspace_id=...&platform=instagram
 * Returns health status, freshness, operational alerts for the social block.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const workspace_id = sp.get('workspace_id')
  if (!workspace_id) return socialErrorResponse(SL_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const platform = sp.get('platform') ?? 'instagram'

  const { result, duration_ms } = await withTiming(async () => {
    // Fetch active watchlists
    const { data: watchlists, error: wlError } = await fetchActiveWatchlists(auth.workspaceId)
    if (wlError) return { error: wlError }

    const wlList = (watchlists ?? []) as Array<Record<string, unknown>>

    // Find most recent scan across all watchlists
    let lastScanAt: string | null = null
    let lastScanStatus: string | null = null
    let totalScanMentions = 0

    for (const wl of wlList) {
      const scanAt = wl.last_scan_at as string | null
      if (scanAt && (!lastScanAt || scanAt > lastScanAt)) {
        lastScanAt = scanAt
        lastScanStatus = (wl.last_scan_status as string) ?? null
      }
      totalScanMentions += ((wl.last_scan_mentions_count as number) ?? 0)
    }

    // Count mentions in last 24h
    const oneDayAgo = new Date(Date.now() - 86400000).toISOString()
    const { data: recentData } = await countMentionsSince(auth.workspaceId, oneDayAgo)
    const mentionsLast24h = Array.isArray(recentData) ? recentData.length : ((recentData as unknown as { count?: number })?.count ?? 0)

    return {
      lastScanAt,
      lastScanStatus,
      totalScanMentions,
      mentionsLast24h,
      activeWatchlists: wlList.length,
    }
  })

  if ('error' in result) return socialErrorResponse(SL_DATA_001_FETCH_FAILED, 500)

  const health = computeSocialHealth({
    workspace_id: auth.workspaceId,
    platform,
    last_scan_at: result.lastScanAt,
    last_scan_status: result.lastScanStatus,
    mentions_last_24h: result.mentionsLast24h,
    active_watchlists: result.activeWatchlists,
  })

  const operationalAlerts = evaluateOperationalAlerts(health)

  logSocial('health_check', { workspace_id: auth.workspaceId, duration_ms, data: { freshness: health.freshness, severity: health.severity, alerts: operationalAlerts.length } })

  return NextResponse.json({
    health,
    operational_alerts: operationalAlerts,
    duration_ms,
  })
}
