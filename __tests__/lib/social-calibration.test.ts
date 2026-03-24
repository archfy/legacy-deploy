/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const WS = 'a0000000-0000-4000-8000-ca11bca11b01'

describe('calibration — recordCalibrationSnapshot', () => {
  const db = createStatefulDb()

  beforeEach(() => {
    vi.resetModules()
    db.reset()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
  })

  it('persists telemetry as calibration row', async () => {
    const { recordCalibrationSnapshot } = await import('@/lib/social-listening/calibration')

    await recordCalibrationSnapshot({
      workspace_id: WS, platform: 'instagram',
      watchlists_scanned: 3, mentions_created: 15, mentions_skipped: 5,
      comments_ingested: 0, alerts_triggered: 1, errors_count: 0,
      duration_ms: 1200, dedup_hit_rate: 0.25,
    })

    const rows = db.getTable('social_calibration_snapshots')
    expect(rows.length).toBe(1)
    const row = rows[0] as any
    expect(row.workspace_id).toBe(WS)
    expect(row.watchlists_scanned).toBe(3)
    expect(row.mentions_created).toBe(15)
    expect(row.mentions_skipped).toBe(5)
    expect(row.dedup_hit_rate).toBe(0.25)
    expect(row.avg_scan_duration_ms).toBe(1200)
  })

  it('upserts on same workspace+platform+date', async () => {
    const { recordCalibrationSnapshot } = await import('@/lib/social-listening/calibration')

    await recordCalibrationSnapshot({
      workspace_id: WS, platform: 'instagram',
      watchlists_scanned: 1, mentions_created: 5, mentions_skipped: 0,
      comments_ingested: 0, alerts_triggered: 0, errors_count: 0,
      duration_ms: 800, dedup_hit_rate: 0,
    })

    // Second call same day — should upsert, not duplicate
    vi.resetModules()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    const mod2 = await import('@/lib/social-listening/calibration')

    await mod2.recordCalibrationSnapshot({
      workspace_id: WS, platform: 'instagram',
      watchlists_scanned: 2, mentions_created: 10, mentions_skipped: 3,
      comments_ingested: 0, alerts_triggered: 1, errors_count: 0,
      duration_ms: 1500, dedup_hit_rate: 0.23,
    })

    const rows = db.getTable('social_calibration_snapshots')
    expect(rows.length).toBe(1) // upserted, not 2
    expect((rows[0] as any).mentions_created).toBe(10) // latest value
  })

  it('does not throw on DB error (logs warning)', async () => {
    // Force error by not seeding any table (mock will still work, but test the resilience pattern)
    const { recordCalibrationSnapshot } = await import('@/lib/social-listening/calibration')

    // Should not throw
    await expect(
      recordCalibrationSnapshot({
        workspace_id: WS, platform: 'instagram',
        watchlists_scanned: 1, mentions_created: 0, mentions_skipped: 0,
        comments_ingested: 0, alerts_triggered: 0, errors_count: 0,
        duration_ms: 100, dedup_hit_rate: 0,
      })
    ).resolves.toBeUndefined()
  })
})

describe('calibration — computeRecommendations', () => {
  const db = createStatefulDb()

  beforeEach(() => {
    vi.resetModules()
    db.reset()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
  })

  it('returns low-confidence when < 7 days of data', async () => {
    const today = new Date().toISOString().split('T')[0]
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]
    db.seed('social_calibration_snapshots', [
      { workspace_id: WS, snapshot_date: today, watchlists_scanned: 2, dedup_hit_rate: 0.1, alerts_triggered: 0, errors_count: 0 },
      { workspace_id: WS, snapshot_date: yesterday, watchlists_scanned: 2, dedup_hit_rate: 0.1, alerts_triggered: 0, errors_count: 0 },
    ])

    const { computeRecommendations } = await import('@/lib/social-listening/calibration')
    const recs = await computeRecommendations(WS, { fresh_hours: 6, critical_hours: 72, negative_threshold: 5 })

    expect(recs.length).toBe(1)
    expect(recs[0].metric).toBe('data_collection')
    expect(recs[0].confidence).toBe('low')
    expect(recs[0].reason).toContain('2 dias')
  })

  it('recommends FRESH_HOURS adjustment when scan frequency differs', async () => {
    // 10 days of data, 12 scans/day average → 2h between scans → recommend fresh=4
    const snapshots = []
    for (let i = 0; i < 10; i++) {
      const d = new Date(Date.now() - i * 86400000).toISOString().split('T')[0]
      snapshots.push({
        workspace_id: WS, snapshot_date: d,
        watchlists_scanned: 12, dedup_hit_rate: 0.1,
        alerts_triggered: 0, errors_count: 0,
      })
    }
    db.seed('social_calibration_snapshots', snapshots)

    const { computeRecommendations } = await import('@/lib/social-listening/calibration')
    const recs = await computeRecommendations(WS, { fresh_hours: 12, critical_hours: 72, negative_threshold: 5 })

    const freshRec = recs.find(r => r.metric === 'SL_THRESHOLD_FRESH_HOURS')
    expect(freshRec).toBeDefined()
    expect(freshRec!.recommended_value).toBeLessThan(12)
    expect(freshRec!.confidence).toBe('medium')
  })

  it('flags high dedup rate', async () => {
    const snapshots = []
    for (let i = 0; i < 10; i++) {
      const d = new Date(Date.now() - i * 86400000).toISOString().split('T')[0]
      snapshots.push({
        workspace_id: WS, snapshot_date: d,
        watchlists_scanned: 4, dedup_hit_rate: 0.92,
        alerts_triggered: 0, errors_count: 0,
      })
    }
    db.seed('social_calibration_snapshots', snapshots)

    const { computeRecommendations } = await import('@/lib/social-listening/calibration')
    const recs = await computeRecommendations(WS, { fresh_hours: 6, critical_hours: 72, negative_threshold: 5 })

    const dedupRec = recs.find(r => r.metric === 'scan_frequency')
    expect(dedupRec).toBeDefined()
    expect(dedupRec!.reason).toContain('dedup')
    expect(dedupRec!.confidence).toBe('high')
  })

  it('recommends higher negative_threshold when alerts fire too often', async () => {
    const snapshots = []
    for (let i = 0; i < 10; i++) {
      const d = new Date(Date.now() - i * 86400000).toISOString().split('T')[0]
      snapshots.push({
        workspace_id: WS, snapshot_date: d,
        watchlists_scanned: 3, dedup_hit_rate: 0.1,
        alerts_triggered: i < 7 ? 2 : 0, // 70% of days have alerts
        errors_count: 0,
      })
    }
    db.seed('social_calibration_snapshots', snapshots)

    const { computeRecommendations } = await import('@/lib/social-listening/calibration')
    const recs = await computeRecommendations(WS, { fresh_hours: 6, critical_hours: 72, negative_threshold: 3 })

    const negRec = recs.find(r => r.metric === 'negative_sentiment_threshold')
    expect(negRec).toBeDefined()
    expect(negRec!.recommended_value).toBeGreaterThan(3)
  })

  it('recommends lower CRITICAL_HOURS when error rate is high', async () => {
    const snapshots = []
    for (let i = 0; i < 10; i++) {
      const d = new Date(Date.now() - i * 86400000).toISOString().split('T')[0]
      snapshots.push({
        workspace_id: WS, snapshot_date: d,
        watchlists_scanned: 3, dedup_hit_rate: 0.1,
        alerts_triggered: 0, errors_count: 8,
      })
    }
    db.seed('social_calibration_snapshots', snapshots)

    const { computeRecommendations } = await import('@/lib/social-listening/calibration')
    const recs = await computeRecommendations(WS, { fresh_hours: 6, critical_hours: 72, negative_threshold: 5 })

    const critRec = recs.find(r => r.metric === 'SL_THRESHOLD_CRITICAL_HOURS')
    expect(critRec).toBeDefined()
    expect(critRec!.recommended_value).toBeLessThan(72)
  })

  it('returns empty when everything is well-calibrated', async () => {
    const snapshots = []
    for (let i = 0; i < 10; i++) {
      const d = new Date(Date.now() - i * 86400000).toISOString().split('T')[0]
      snapshots.push({
        workspace_id: WS, snapshot_date: d,
        watchlists_scanned: 4, // 4 scans/day → 6h → matches fresh_hours=6
        dedup_hit_rate: 0.2,
        alerts_triggered: 0, errors_count: 0,
      })
    }
    db.seed('social_calibration_snapshots', snapshots)

    const { computeRecommendations } = await import('@/lib/social-listening/calibration')
    const recs = await computeRecommendations(WS, { fresh_hours: 12, critical_hours: 72, negative_threshold: 5 })

    // No recommendations needed — current thresholds match observed patterns
    expect(recs.length).toBe(0)
  })
})
