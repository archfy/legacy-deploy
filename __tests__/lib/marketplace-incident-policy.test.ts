// ═══════════════════════════════════════════════════════════════════════
// Incident policy — thresholds, counters, escalation
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, beforeEach } from 'vitest'
import {
  loadThresholds, THRESHOLDS,
  recordIncident, countRecentAlerts, countRecentIncidents,
  getIncidentLog, resetIncidentLog,
  applyEscalation, processAlerts,
} from '@/lib/marketplaces/incident-policy'
import type { MarketplaceAlert } from '@/lib/marketplaces/alerts'

function mkAlert(overrides: Partial<MarketplaceAlert> = {}): MarketplaceAlert {
  return {
    code: 'MK-STALE-001',
    severity: 'warn',
    marketplace: 'shopee',
    message: 'Test alert',
    action: 'Test action',
    isIncident: false,
    ...overrides,
  }
}

// ═══ Thresholds ═══

describe('Configurable thresholds', () => {
  it('loadThresholds returns sensible defaults', () => {
    const t = loadThresholds()
    expect(t.autoDays).toBe(1)
    expect(t.manualDays).toBe(7)
    expect(t.criticalMultiplier).toBe(3)
    expect(t.driftWarnPct).toBe(15)
    expect(t.driftCriticalPct).toBe(30)
    expect(t.escalationWarnCount).toBe(3)
    expect(t.escalationWindowHours).toBe(24)
  })

  it('THRESHOLDS is pre-loaded and matches defaults', () => {
    expect(THRESHOLDS.autoDays).toBe(1)
    expect(THRESHOLDS.manualDays).toBe(7)
  })

  it('env vars override defaults', () => {
    const orig = process.env.MK_THRESHOLD_AUTO_DAYS
    process.env.MK_THRESHOLD_AUTO_DAYS = '2'
    const t = loadThresholds()
    expect(t.autoDays).toBe(2)
    if (orig) process.env.MK_THRESHOLD_AUTO_DAYS = orig
    else delete process.env.MK_THRESHOLD_AUTO_DAYS
  })

  it('invalid env var falls back to default', () => {
    const orig = process.env.MK_THRESHOLD_AUTO_DAYS
    process.env.MK_THRESHOLD_AUTO_DAYS = 'not-a-number'
    const t = loadThresholds()
    expect(t.autoDays).toBe(1) // fallback
    if (orig) process.env.MK_THRESHOLD_AUTO_DAYS = orig
    else delete process.env.MK_THRESHOLD_AUTO_DAYS
  })
})

// ═══ Incident counters ═══

describe('Incident counters', () => {
  beforeEach(() => resetIncidentLog())

  it('recordIncident adds to log', () => {
    recordIncident(mkAlert())
    expect(getIncidentLog()).toHaveLength(1)
    expect(getIncidentLog()[0].code).toBe('MK-STALE-001')
  })

  it('countRecentAlerts counts by marketplace', () => {
    recordIncident(mkAlert({ marketplace: 'shopee' }))
    recordIncident(mkAlert({ marketplace: 'shopee' }))
    recordIncident(mkAlert({ marketplace: 'magalu' }))
    expect(countRecentAlerts('shopee')).toBe(2)
    expect(countRecentAlerts('magalu')).toBe(1)
    expect(countRecentAlerts('netshoes')).toBe(0)
  })

  it('countRecentAlerts filters by code', () => {
    recordIncident(mkAlert({ code: 'MK-STALE-001' }))
    recordIncident(mkAlert({ code: 'MK-STALE-001' }))
    recordIncident(mkAlert({ code: 'MK-DRIFT-001' }))
    expect(countRecentAlerts('shopee', 'MK-STALE-001')).toBe(2)
    expect(countRecentAlerts('shopee', 'MK-DRIFT-001')).toBe(1)
  })

  it('countRecentIncidents counts only isIncident=true', () => {
    recordIncident(mkAlert({ isIncident: false }))
    recordIncident(mkAlert({ isIncident: true, code: 'MK-SYNC-001', severity: 'critical' }))
    recordIncident(mkAlert({ isIncident: true, code: 'MK-STALE-002', severity: 'critical' }))
    expect(countRecentIncidents()).toBe(2)
  })

  it('resetIncidentLog clears everything', () => {
    recordIncident(mkAlert())
    recordIncident(mkAlert())
    expect(getIncidentLog()).toHaveLength(2)
    resetIncidentLog()
    expect(getIncidentLog()).toHaveLength(0)
  })
})

// ═══ Escalation policy ═══

describe('Escalation policy', () => {
  beforeEach(() => resetIncidentLog())

  it('critical alert is not escalated', () => {
    const result = applyEscalation(mkAlert({ severity: 'critical' }))
    expect(result.escalated).toBe(false)
    expect(result.finalSeverity).toBe('critical')
  })

  it('warn alert below threshold is not escalated', () => {
    const result = applyEscalation(mkAlert({ severity: 'warn' }))
    expect(result.escalated).toBe(false)
    expect(result.finalSeverity).toBe('warn')
  })

  it('warn alert escalates after N recent alerts for same marketplace', () => {
    // Record enough alerts to hit threshold (default: 3)
    for (let i = 0; i < THRESHOLDS.escalationWarnCount; i++) {
      recordIncident(mkAlert({ marketplace: 'shopee' }))
    }

    const result = applyEscalation(mkAlert({ marketplace: 'shopee', severity: 'warn' }))
    expect(result.escalated).toBe(true)
    expect(result.originalSeverity).toBe('warn')
    expect(result.finalSeverity).toBe('critical')
    expect(result.reason).toContain('shopee')
    expect(result.reason).toContain(`${THRESHOLDS.escalationWarnCount}`)
  })

  it('escalation is marketplace-specific (other marketplace not affected)', () => {
    for (let i = 0; i < THRESHOLDS.escalationWarnCount; i++) {
      recordIncident(mkAlert({ marketplace: 'shopee' }))
    }

    // Shopee escalated
    expect(applyEscalation(mkAlert({ marketplace: 'shopee' })).escalated).toBe(true)
    // Magalu NOT escalated (different marketplace)
    expect(applyEscalation(mkAlert({ marketplace: 'magalu' })).escalated).toBe(false)
  })

  it('same-code repetition triggers escalation', () => {
    for (let i = 0; i < THRESHOLDS.escalationWarnCount; i++) {
      recordIncident(mkAlert({ code: 'MK-DRIFT-001', marketplace: 'shopee' }))
    }
    const result = applyEscalation(mkAlert({ code: 'MK-DRIFT-001', marketplace: 'shopee' }))
    expect(result.escalated).toBe(true)
    expect(result.finalSeverity).toBe('critical')
    expect(result.reason).toBeTruthy()
  })
})

// ═══ processAlerts integration ═══

describe('processAlerts — full pipeline', () => {
  beforeEach(() => resetIncidentLog())

  it('records alerts and returns escalation info', () => {
    const alerts = [mkAlert({ marketplace: 'shopee' })]
    const processed = processAlerts(alerts)

    expect(processed).toHaveLength(1)
    expect(processed[0].escalation).toBeDefined()
    expect(processed[0].escalation.escalated).toBe(false)
    // Alert was recorded
    expect(getIncidentLog()).toHaveLength(1)
  })

  it('escalates repeated alerts in same batch', () => {
    // Pre-seed 2 alerts (threshold is 3)
    recordIncident(mkAlert({ marketplace: 'shopee' }))
    recordIncident(mkAlert({ marketplace: 'shopee' }))

    // This batch adds 1 more → crosses threshold for second alert
    const alerts = [
      mkAlert({ marketplace: 'shopee' }),
      mkAlert({ marketplace: 'shopee' }),
    ]
    const processed = processAlerts(alerts)

    // First alert: 3 total (2 pre + 1 this) → escalated
    expect(processed[0].escalation.escalated).toBe(true)
    // Second alert: 4 total → also escalated
    expect(processed[1].escalation.escalated).toBe(true)
    expect(processed[1].severity).toBe('critical')
    expect(processed[1].isIncident).toBe(true)
  })

  it('non-escalated alert preserves original severity', () => {
    const processed = processAlerts([mkAlert({ severity: 'warn' })])
    expect(processed[0].severity).toBe('warn')
    expect(processed[0].isIncident).toBe(false)
  })
})

// ═══ Threshold integration with health model ═══

describe('Thresholds govern health model', () => {
  it('health-model imports THRESHOLDS', () => {
    const fs = require('fs')
    const src = fs.readFileSync('lib/marketplaces/health-model.ts', 'utf-8')
    expect(src).toContain("from './incident-policy'")
    expect(src).toContain('THRESHOLDS.autoDays')
    expect(src).toContain('THRESHOLDS.manualDays')
    expect(src).toContain('THRESHOLDS.criticalMultiplier')
    expect(src).toContain('THRESHOLDS.driftCriticalPct')
  })

  it('alerts.ts imports THRESHOLDS for drift', () => {
    const fs = require('fs')
    const src = fs.readFileSync('lib/marketplaces/alerts.ts', 'utf-8')
    expect(src).toContain("from './incident-policy'")
    expect(src).toContain('THRESHOLDS.driftCriticalPct')
  })

  it('consolidated route uses processAlerts', () => {
    const fs = require('fs')
    const src = fs.readFileSync('app/api/marketplaces/consolidated/route.ts', 'utf-8')
    expect(src).toContain("from '@/lib/marketplaces/incident-policy'")
    expect(src).toContain('processAlerts')
    expect(src).toContain('logEscalation')
  })
})
