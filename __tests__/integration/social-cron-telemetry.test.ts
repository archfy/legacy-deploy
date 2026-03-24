/* eslint-disable @typescript-eslint/no-explicit-any */
// ═══════════════════════════════════════════════════════════════════════
// Social Cron Sync — Stateful test with health → scan → telemetry
//
// Proves: health before scan → scheduler runs → mentions created →
//         cursor updated → telemetry emitted with real counts →
//         health after scan improved
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const WS = 'a0000000-0000-4000-8000-ccccccccc001'

describe('Cron Sync — stateful with health + telemetry', () => {
  const db = createStatefulDb()
  const telemetryCalls: any[] = []

  beforeEach(() => {
    vi.resetModules()
    db.reset()
    telemetryCalls.length = 0

    db.seed('workspace_integrations', [{
      id: 'int-cron-t', workspace_id: WS, provider: 'meta_ads',
      status: 'connected_ready', credentials_encrypted: 'tok-cron',
      metadata: { ig_user_id: 'ig_cron_t', access_token: 'tok-cron' },
      token_expires_at: new Date(Date.now() + 86400000).toISOString(),
    }])

    db.seed('social_watchlists', [{
      id: 'a0000000-0000-4000-8000-000000wl0001',
      workspace_id: WS, name: 'Telemetry WL', status: 'active',
      scan_cursor: '', last_scan_at: null, last_scan_status: 'never',
      last_scan_mentions_count: 0, last_scan_error: null,
    }])
    db.seed('social_watch_keywords', [
      { id: 'kw-t1', watchlist_id: 'a0000000-0000-4000-8000-000000wl0001', keyword: 'vitamina', match_type: 'contains' },
    ])
    db.seed('social_watch_creators', [])
    db.seed('social_alert_rules', [])

    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    vi.doMock('@/lib/integrations/token-crypto', () => ({
      decryptToken: (v: string) => v,
      isEncryptionEnabled: () => false,
    }))

    // Mock provider fetch to return controlled posts
    vi.doMock('@/lib/social-listening/providers/fetch', () => ({
      fetchFromProvider: vi.fn().mockResolvedValue({
        posts: [
          { id: 'cron-t-p1', platform: 'instagram', caption: 'Vitamina C essencial para saúde', timestamp: '2025-03-21T08:00:00Z', username: 'health_fan', like_count: 200, comments_count: 12 },
          { id: 'cron-t-p2', platform: 'instagram', caption: 'Meu café da manhã', timestamp: '2025-03-21T09:00:00Z', username: 'random' },
        ],
        next_cursor: 'cursor_t2',
        has_more: true,
      }),
    }))

    // Capture telemetry calls
    vi.doMock('@/lib/social-listening/observability', async () => {
      const actual = await vi.importActual<typeof import('@/lib/social-listening/observability')>('@/lib/social-listening/observability')
      return {
        ...actual,
        logScanTelemetry: (t: any) => { telemetryCalls.push(t); return actual.logScanTelemetry(t) },
      }
    })
  })

  it('health before scan → scan → mentions → cursor → telemetry → health after', async () => {
    const { computeSocialHealth } = await import('@/lib/social-listening/health-model')
    const { evaluateOperationalAlerts } = await import('@/lib/social-listening/operational-alerts')

    // ── Health BEFORE scan ──
    const healthBefore = computeSocialHealth({
      workspace_id: WS, platform: 'instagram',
      last_scan_at: null, last_scan_status: null,
      mentions_last_24h: 0, active_watchlists: 1,
      connector_ready: true,
    })
    expect(healthBefore.freshness).toBe('unknown')
    const alertsBefore = evaluateOperationalAlerts(healthBefore)
    expect(alertsBefore.some(a => a.code === 'SL-EMPTY-001')).toBe(false) // has active watchlist
    // But SL-EMPTY-002 wouldn't fire because freshness is 'unknown'

    // ── Run scheduler ──
    const { runSocialSync } = await import('@/lib/social-listening/scheduler')
    const result = await runSocialSync(WS)

    // ── Verify scan results ──
    expect(result.watchlists_processed).toBe(1)
    expect(result.mentions_created).toBe(1) // only 'vitamina' post matches
    expect(result.mentions_skipped).toBe(0)
    expect(result.duration_ms).toBeGreaterThanOrEqual(0)

    // ── Verify mentions persisted ──
    const mentions = db.getTable('social_mentions')
    expect(mentions.length).toBe(1)
    expect((mentions[0] as any).matched_term).toBe('vitamina')

    // ── Verify cursor updated ──
    const wls = db.getTable('social_watchlists')
    expect((wls[0] as any).scan_cursor).toBe('cursor_t2')
    expect((wls[0] as any).last_scan_status).toBe('success')

    // ── Verify telemetry emitted with real counts ──
    expect(telemetryCalls.length).toBeGreaterThanOrEqual(1)
    const t = telemetryCalls[0]
    expect(t.workspace_id).toBe(WS)
    expect(t.watchlists_scanned).toBe(1)
    expect(t.mentions_created).toBe(1)
    expect(t.mentions_skipped).toBe(0)
    expect(t.errors_count).toBe(0)
    expect(t.duration_ms).toBeGreaterThanOrEqual(0)
    expect(typeof t.dedup_hit_rate).toBe('number')

    // ── Health AFTER scan ──
    const healthAfter = computeSocialHealth({
      workspace_id: WS, platform: 'instagram',
      last_scan_at: new Date().toISOString(),
      last_scan_status: 'success',
      mentions_last_24h: 1, active_watchlists: 1,
      connector_ready: true,
      dedup_hit_rate: t.dedup_hit_rate,
    })
    expect(healthAfter.freshness).toBe('fresh')
    expect(healthAfter.severity).toBe('ok')
    const alertsAfter = evaluateOperationalAlerts(healthAfter)
    expect(alertsAfter.some(a => a.code === 'SL-STALE-001')).toBe(false) // fresh now
    expect(alertsAfter.some(a => a.code === 'SL-DEDUP-001')).toBe(false) // low dedup rate
  })
})
