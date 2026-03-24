// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/scheduler.ts
// Live scheduler — fetches from provider, uses delta cursor, retries.
// ═══════════════════════════════════════════════════════════════════════

import { fetchActiveWatchlists, updateWatchlistCursor } from './db'
import { scanWatchlist } from './ingestion/engine'
import { validateConnector } from './connector-validation'
import { fetchFromProvider } from './providers/fetch'
import { canProceed } from './rate-limit'
import { withRetry } from './rate-limit'
import { logScan } from './scan-observability'
import { logScanTelemetry } from './observability'
import { recordCalibrationSnapshot } from './calibration'
import { processOperationalAlerts } from './incident-policy'
import { computeSocialHealth } from './health-model'
import { evaluateOperationalAlerts } from './operational-alerts'


type CronResult = {
  watchlists_processed: number
  mentions_created: number
  mentions_skipped: number
  errors: string[]
  duration_ms: number
}

/**
 * Run incremental social sync for all active watchlists in a workspace.
 * LIVE: validates connector → fetches posts from provider using cursor →
 * scans against watchlist → persists mentions → updates cursor.
 */
export async function runSocialSync(workspaceId: string): Promise<CronResult> {
  const start = Date.now()
  const errors: string[] = []
  let totalCreated = 0
  let totalSkipped = 0
  let totalAlerts = 0
  let processed = 0

  logScan('social_scan_started', { workspace_id: workspaceId, message: 'Cron sync started' })

  // 1. Validate connector
  const validation = await validateConnector(workspaceId, 'instagram')
  if (!validation.valid) {
    logScan('social_scan_skipped', { workspace_id: workspaceId, message: `Connector invalid: ${validation.reason_human}` })
    return { watchlists_processed: 0, mentions_created: 0, mentions_skipped: 0, errors: [validation.reason_human ?? 'Connector invalid'], duration_ms: Date.now() - start }
  }

  // 2. Rate limit check
  if (!canProceed(workspaceId)) {
    logScan('social_scan_skipped', { workspace_id: workspaceId, message: 'Rate limit exceeded' })
    return { watchlists_processed: 0, mentions_created: 0, mentions_skipped: 0, errors: ['Rate limit exceeded'], duration_ms: Date.now() - start }
  }

  // 3. Fetch active watchlists with their cursors
  const { data: watchlists } = await fetchActiveWatchlists(workspaceId)

  if (!watchlists || (watchlists as unknown[]).length === 0) {
    logScan('social_scan_skipped', { workspace_id: workspaceId, message: 'No active watchlists' })
    return { watchlists_processed: 0, mentions_created: 0, mentions_skipped: 0, errors: [], duration_ms: Date.now() - start }
  }

  // 4. Fetch posts from provider (delta: use cursor if available)
  for (const wl of watchlists as Array<Record<string, unknown>>) {
    try {
      const cursor = (wl.scan_cursor as string) || undefined

      // Fetch with retry + backoff
      const fetchResult = await withRetry(
        () => fetchFromProvider(workspaceId, 'instagram', { cursor, limit: 25 }),
        { maxAttempts: 3, baseDelayMs: 1000, maxDelayMs: 10000 },
      )

      // 5. Scan posts against this watchlist
      const result = await scanWatchlist(workspaceId, String(wl.id), fetchResult.posts)
      totalCreated += result.mentions_created
      totalSkipped += result.mentions_skipped
      totalAlerts += result.alerts_triggered
      errors.push(...result.errors)
      processed++

      // 6. Update cursor for next delta sync
      if (fetchResult.next_cursor) {
        await updateWatchlistCursor(String(wl.id), fetchResult.next_cursor)
      }
    } catch (err) {
      const msg = `Watchlist ${wl.name}: ${err instanceof Error ? err.message : String(err)}`
      errors.push(msg)
      logScan('social_scan_failed', { workspace_id: workspaceId, data: { watchlist_id: wl.id, error: String(err) } })
    }
  }

  const duration_ms = Date.now() - start
  logScan('social_scan_succeeded', { workspace_id: workspaceId, duration_ms, data: { processed, created: totalCreated, skipped: totalSkipped } })

  // Consolidated telemetry for dashboards (8 numeric fields)
  const telemetry = {
    workspace_id: workspaceId,
    platform: 'instagram',
    watchlists_scanned: processed,
    mentions_created: totalCreated,
    mentions_skipped: totalSkipped,
    comments_ingested: 0,
    alerts_triggered: totalAlerts,
    errors_count: errors.length,
    duration_ms,
    dedup_hit_rate: (totalCreated + totalSkipped) > 0 ? totalSkipped / (totalCreated + totalSkipped) : 0,
  }
  logScanTelemetry(telemetry)

  // Record calibration snapshot for threshold tuning
  await recordCalibrationSnapshot(telemetry)

  // Evaluate operational health → record incidents
  const health = computeSocialHealth({
    workspace_id: workspaceId,
    platform: 'instagram',
    last_scan_at: new Date().toISOString(),
    last_scan_status: errors.length > 0 ? 'partial' : 'success',
    mentions_last_24h: totalCreated,
    active_watchlists: processed,
    connector_ready: true,
    dedup_hit_rate: telemetry.dedup_hit_rate,
  })
  const opAlerts = evaluateOperationalAlerts(health)
  if (opAlerts.length > 0) {
    await processOperationalAlerts(workspaceId, opAlerts)
  }

  return { watchlists_processed: processed, mentions_created: totalCreated, mentions_skipped: totalSkipped, errors, duration_ms }
}
