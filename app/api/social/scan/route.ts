import { logSocial } from '@/lib/social-listening/observability'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { scanRequestSchema } from '@/lib/social-listening/contracts/schemas'
import { socialErrorResponse, SL_AUTH_002_WORKSPACE_ACCESS, SL_INPUT_002_INVALID_BODY } from '@/lib/social-listening/errors'
import { scanWatchlist } from '@/lib/social-listening/ingestion/engine'
import { validateConnector } from '@/lib/social-listening/connector-validation'
import { fetchFromProvider } from '@/lib/social-listening/providers/fetch'
import { withRetry } from '@/lib/social-listening/rate-limit'
import type { RawPost } from '@/lib/social-listening/capture/types'
import { computeSocialHealth } from '@/lib/social-listening/health-model'
import { evaluateOperationalAlerts } from '@/lib/social-listening/operational-alerts'

/**
 * POST /api/social/scan
 * Manual scan. If posts[] provided, uses them directly.
 * If not, fetches from provider (live scan).
 */
export async function POST(req: NextRequest) {
  logSocial('social_scan_post_called', {})
  const start = Date.now()
  const raw = await req.json().catch(() => null)
  const parsed = scanRequestSchema.safeParse(raw)
  if (!parsed.success) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // Validate connector
  const validation = await validateConnector(auth.workspaceId, body.platform ?? 'instagram')
  if (!validation.valid) {
    return NextResponse.json({
      error: validation.reason_human,
      code: validation.reason_code ?? 'SL-CONNECTOR-001',
      connector_status: validation }, { status: 422 })
  }

  // Resolve posts: use provided posts or fetch from provider
  let posts: RawPost[]
  if (Array.isArray(body.posts) && body.posts.length > 0) {
    posts = body.posts as unknown as RawPost[]
  } else {
    // Live fetch with retry
    const fetchResult = await withRetry(
      () => fetchFromProvider(auth.workspaceId, body.platform ?? 'instagram', { limit: body.limit ?? 25 }),
      { maxAttempts: 3, baseDelayMs: 1000, maxDelayMs: 10000 },
    )
    posts = fetchResult.posts
  }

  const result = await scanWatchlist(auth.workspaceId, body.watchlist_id, posts)

  // Compute health after scan
  const health = computeSocialHealth({
    workspace_id: auth.workspaceId,
    platform: body.platform,
    last_scan_at: new Date().toISOString(),
    last_scan_status: result.errors.length === 0 ? 'success' : 'partial',
    mentions_last_24h: result.mentions_created,
    active_watchlists: 1 })
  const operationalAlerts = evaluateOperationalAlerts(health)

  const duration_ms = Date.now() - start
  return NextResponse.json({
    success: result.errors.length === 0,
    ...result,
    health,
    operational_alerts: operationalAlerts,
    route_duration_ms: duration_ms })
}
