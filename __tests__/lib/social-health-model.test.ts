import { describe, it, expect } from 'vitest'
import { assessFreshness, assessSeverity, computeSocialHealth, THRESHOLDS } from '@/lib/social-listening/health-model'
import { evaluateOperationalAlerts, ALL_OPERATIONAL_CODES } from '@/lib/social-listening/operational-alerts'

describe('Health Model — assessFreshness', () => {
  it('null → unknown', () => {
    expect(assessFreshness(null).freshness).toBe('unknown')
  })

  it('recent scan → fresh', () => {
    const recent = new Date(Date.now() - 1 * 3600000).toISOString() // 1h ago
    expect(assessFreshness(recent).freshness).toBe('fresh')
  })

  it('old scan → stale', () => {
    const old = new Date(Date.now() - 30 * 3600000).toISOString() // 30h ago
    expect(assessFreshness(old).freshness).toBe('stale')
  })

  it('very old scan → critical', () => {
    const veryOld = new Date(Date.now() - 100 * 3600000).toISOString()
    expect(assessFreshness(veryOld).freshness).toBe('critical')
  })
})

describe('Health Model — assessSeverity', () => {
  it('fresh + success → ok', () => { expect(assessSeverity('fresh', 'success')).toBe('ok') })
  it('fresh + partial → warning', () => { expect(assessSeverity('fresh', 'partial')).toBe('warning') })
  it('stale → warning', () => { expect(assessSeverity('stale', 'success')).toBe('warning') })
  it('critical → critical', () => { expect(assessSeverity('critical', 'success')).toBe('critical') })
  it('unknown → unknown', () => { expect(assessSeverity('unknown', null)).toBe('unknown') })
  it('any + failed → critical', () => { expect(assessSeverity('fresh', 'failed')).toBe('critical') })
})

describe('Health Model — computeSocialHealth', () => {
  it('returns complete health object', () => {
    const h = computeSocialHealth({
      workspace_id: 'ws1', platform: 'instagram',
      last_scan_at: new Date(Date.now() - 2 * 3600000).toISOString(),
      last_scan_status: 'success',
      mentions_last_24h: 15, active_watchlists: 3,
    })
    expect(h.freshness).toBe('fresh')
    expect(h.severity).toBe('ok')
    expect(h.hours_since_scan).toBeCloseTo(2, 0)
    expect(h.details).toContain('atualizado')
  })

  it('no watchlists → specific message', () => {
    const h = computeSocialHealth({
      workspace_id: 'ws1', platform: 'instagram',
      last_scan_at: null, last_scan_status: null,
      mentions_last_24h: 0, active_watchlists: 0,
    })
    expect(h.details).toContain('Nenhuma watchlist')
  })
})

describe('Health Model — thresholds are configurable', () => {
  it('exports THRESHOLDS', () => {
    expect(typeof THRESHOLDS.FRESH_HOURS).toBe('number')
    expect(typeof THRESHOLDS.STALE_HOURS).toBe('number')
    expect(typeof THRESHOLDS.CRITICAL_HOURS).toBe('number')
  })
})

describe('Operational Alerts — evaluateOperationalAlerts', () => {
  it('healthy data → no alerts', () => {
    const alerts = evaluateOperationalAlerts({
      workspace_id: 'ws1', platform: 'instagram',
      freshness: 'fresh', severity: 'ok',
      last_scan_at: new Date().toISOString(), last_scan_status: 'success',
      hours_since_scan: 1, mentions_last_24h: 10, active_watchlists: 2,
      connector_ready: true, dedup_hit_rate: null,
      details: '',
    })
    expect(alerts).toHaveLength(0)
  })

  it('stale data → SL-STALE-001', () => {
    const alerts = evaluateOperationalAlerts({
      workspace_id: 'ws1', platform: 'instagram',
      freshness: 'stale', severity: 'warning',
      last_scan_at: new Date(Date.now() - 30 * 3600000).toISOString(),
      last_scan_status: 'success',
      hours_since_scan: 30, mentions_last_24h: 5, active_watchlists: 1,
      connector_ready: true, dedup_hit_rate: null,
      details: '',
    })
    expect(alerts.some(a => a.code === 'SL-STALE-001')).toBe(true)
  })

  it('critical data → SL-STALE-002', () => {
    const alerts = evaluateOperationalAlerts({
      workspace_id: 'ws1', platform: 'instagram',
      freshness: 'critical', severity: 'critical',
      last_scan_at: new Date(Date.now() - 100 * 3600000).toISOString(),
      last_scan_status: 'success',
      hours_since_scan: 100, mentions_last_24h: 0, active_watchlists: 1,
      connector_ready: true, dedup_hit_rate: null,
      details: '',
    })
    expect(alerts.some(a => a.code === 'SL-STALE-002')).toBe(true)
  })

  it('failed scan → SL-SCAN-001', () => {
    const alerts = evaluateOperationalAlerts({
      workspace_id: 'ws1', platform: 'instagram',
      freshness: 'fresh', severity: 'critical',
      last_scan_at: new Date().toISOString(), last_scan_status: 'failed',
      hours_since_scan: 1, mentions_last_24h: 0, active_watchlists: 1,
      connector_ready: true, dedup_hit_rate: null,
      details: '',
    })
    expect(alerts.some(a => a.code === 'SL-SCAN-001')).toBe(true)
  })

  it('no watchlists → SL-EMPTY-001', () => {
    const alerts = evaluateOperationalAlerts({
      workspace_id: 'ws1', platform: 'instagram',
      freshness: 'fresh', severity: 'ok',
      last_scan_at: new Date().toISOString(), last_scan_status: 'success',
      hours_since_scan: 1, mentions_last_24h: 0, active_watchlists: 0,
      connector_ready: true, dedup_hit_rate: null,
      details: '',
    })
    expect(alerts.some(a => a.code === 'SL-EMPTY-001')).toBe(true)
  })

  it('ALL_OPERATIONAL_CODES has 8 codes', () => {
    expect(ALL_OPERATIONAL_CODES).toHaveLength(8)
  })
})

describe('Operational Alerts — SL-CONN-001 + SL-DEDUP-001', () => {
  it('SL-CONN-001: connector not ready', () => {
    const alerts = evaluateOperationalAlerts({
      workspace_id: 'ws1', platform: 'instagram',
      freshness: 'fresh', severity: 'ok',
      last_scan_at: new Date().toISOString(), last_scan_status: 'success',
      hours_since_scan: 1, mentions_last_24h: 10, active_watchlists: 2,
      connector_ready: false, dedup_hit_rate: null,
      details: '',
    })
    expect(alerts.some(a => a.code === 'SL-CONN-001')).toBe(true)
    expect(alerts.find(a => a.code === 'SL-CONN-001')!.severity).toBe('critical')
  })

  it('SL-CONN-001: connector ready → no alert', () => {
    const alerts = evaluateOperationalAlerts({
      workspace_id: 'ws1', platform: 'instagram',
      freshness: 'fresh', severity: 'ok',
      last_scan_at: new Date().toISOString(), last_scan_status: 'success',
      hours_since_scan: 1, mentions_last_24h: 10, active_watchlists: 2,
      connector_ready: true, dedup_hit_rate: null,
      details: '',
    })
    expect(alerts.some(a => a.code === 'SL-CONN-001')).toBe(false)
  })

  it('SL-DEDUP-001: dedup rate > 90%', () => {
    const alerts = evaluateOperationalAlerts({
      workspace_id: 'ws1', platform: 'instagram',
      freshness: 'fresh', severity: 'ok',
      last_scan_at: new Date().toISOString(), last_scan_status: 'success',
      hours_since_scan: 1, mentions_last_24h: 5, active_watchlists: 1,
      connector_ready: true, dedup_hit_rate: 0.95,
      details: '',
    })
    expect(alerts.some(a => a.code === 'SL-DEDUP-001')).toBe(true)
    expect(alerts.find(a => a.code === 'SL-DEDUP-001')!.severity).toBe('warning')
    expect(alerts.find(a => a.code === 'SL-DEDUP-001')!.message).toContain('95%')
  })

  it('SL-DEDUP-001: normal dedup rate → no alert', () => {
    const alerts = evaluateOperationalAlerts({
      workspace_id: 'ws1', platform: 'instagram',
      freshness: 'fresh', severity: 'ok',
      last_scan_at: new Date().toISOString(), last_scan_status: 'success',
      hours_since_scan: 1, mentions_last_24h: 10, active_watchlists: 2,
      connector_ready: true, dedup_hit_rate: 0.3,
      details: '',
    })
    expect(alerts.some(a => a.code === 'SL-DEDUP-001')).toBe(false)
  })

  it('SL-DEDUP-001: null dedup rate → no alert', () => {
    const alerts = evaluateOperationalAlerts({
      workspace_id: 'ws1', platform: 'instagram',
      freshness: 'fresh', severity: 'ok',
      last_scan_at: new Date().toISOString(), last_scan_status: 'success',
      hours_since_scan: 1, mentions_last_24h: 10, active_watchlists: 2,
      connector_ready: true, dedup_hit_rate: null,
      details: '',
    })
    expect(alerts.some(a => a.code === 'SL-DEDUP-001')).toBe(false)
  })
})
