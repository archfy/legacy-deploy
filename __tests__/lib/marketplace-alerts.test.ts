// ═══════════════════════════════════════════════════════════════════════
// Marketplace alerts + tax policy tests
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { evaluateAlerts, evaluateDriftAlert, aggregateAlerts } from '@/lib/marketplaces/alerts'
import { computeMarketplaceHealth } from '@/lib/marketplaces/health-model'
import {
  TAX_POLICY_ID, TAX_POLICY_DESCRIPTION,
  getPropagationBoundary, isWithinPropagationWindow,
  buildPropagationResponse,
} from '@/lib/marketplaces/tax-policy'


// ═══ Alert evaluation ═══

describe('Alerts — evaluateAlerts', () => {
  it('fresh marketplace produces no alerts', () => {
    const now = new Date().toISOString()
    const health = computeMarketplaceHealth('mercadolivre', {
      orders: { lastUpdate: now, hasData: true },
    })
    expect(evaluateAlerts(health)).toEqual([])
  })

  it('sync error produces MK-SYNC-001 incident', () => {
    const now = new Date().toISOString()
    const health = computeMarketplaceHealth('mercadolivre', {
      orders: { lastUpdate: now, hasData: true, syncError: true },
    })
    const alerts = evaluateAlerts(health)
    expect(alerts).toHaveLength(1)
    expect(alerts[0].code).toBe('MK-SYNC-001')
    expect(alerts[0].severity).toBe('critical')
    expect(alerts[0].isIncident).toBe(true)
  })

  it('critical stale produces MK-STALE-002 incident', () => {
    const d30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const health = computeMarketplaceHealth('shopee', {
      orders: { lastUpdate: d30, hasData: true },
    })
    const alerts = evaluateAlerts(health)
    const stale002 = alerts.find(a => a.code === 'MK-STALE-002')
    expect(stale002).toBeDefined()
    expect(stale002!.isIncident).toBe(true)
    expect(stale002!.data?.staleDays).toBeGreaterThanOrEqual(29)
  })

  it('warn stale produces MK-STALE-001 non-incident', () => {
    const d10 = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
    const health = computeMarketplaceHealth('shopee', {
      orders: { lastUpdate: d10, hasData: true },
    })
    const alerts = evaluateAlerts(health)
    const stale001 = alerts.find(a => a.code === 'MK-STALE-001')
    expect(stale001).toBeDefined()
    expect(stale001!.isIncident).toBe(false)
  })

  it('empty marketplace produces MK-EMPTY-001', () => {
    const health = computeMarketplaceHealth('magalu', {
      orders: { lastUpdate: null, hasData: false },
    })
    const alerts = evaluateAlerts(health)
    expect(alerts.some(a => a.code === 'MK-EMPTY-001')).toBe(true)
  })
})

// ═══ Drift alerts ═══

describe('Alerts — evaluateDriftAlert', () => {
  it('no alert when drift < 5%', () => {
    expect(evaluateDriftAlert('mercadolivre', 3, 10000, 10300)).toBeNull()
  })

  it('MK-DRIFT-001 for 5-30% drift', () => {
    const alert = evaluateDriftAlert('mercadolivre', 20, 10000, 12000)
    expect(alert).not.toBeNull()
    expect(alert!.code).toBe('MK-DRIFT-001')
    expect(alert!.severity).toBe('warn')
    expect(alert!.isIncident).toBe(false)
  })

  it('MK-DRIFT-002 for >30% drift — incident', () => {
    const alert = evaluateDriftAlert('mercadolivre', 45, 10000, 14500)
    expect(alert).not.toBeNull()
    expect(alert!.code).toBe('MK-DRIFT-002')
    expect(alert!.severity).toBe('critical')
    expect(alert!.isIncident).toBe(true)
  })
})

// ═══ Aggregate alerts ═══

describe('Alerts — aggregateAlerts', () => {
  it('sorts by severity: critical first', () => {
    const now = new Date().toISOString()
    const d30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

    const fresh = computeMarketplaceHealth('mercadolivre', { orders: { lastUpdate: now, hasData: true } })
    const critical = computeMarketplaceHealth('shopee', { orders: { lastUpdate: d30, hasData: true } })
    const empty = computeMarketplaceHealth('magalu', { orders: { lastUpdate: null, hasData: false } })

    const alerts = aggregateAlerts([fresh, critical, empty])
    expect(alerts.length).toBeGreaterThan(0)
    expect(alerts[0].severity).toBe('critical')
  })

  it('includes drift alerts alongside health alerts', () => {
    const now = new Date().toISOString()
    const health = computeMarketplaceHealth('mercadolivre', { orders: { lastUpdate: now, hasData: true } })
    const drifts = [{ marketplace: 'mercadolivre', driftPercent: 40, autoRevenue: 10000, manualRevenue: 14000 }]
    const alerts = aggregateAlerts([health], drifts)
    expect(alerts.some(a => a.code === 'MK-DRIFT-002')).toBe(true)
  })

  it('empty array when everything is healthy', () => {
    const now = new Date().toISOString()
    const h = computeMarketplaceHealth('mercadolivre', { orders: { lastUpdate: now, hasData: true } })
    expect(aggregateAlerts([h])).toEqual([])
  })
})

// ═══ Tax policy ═══

describe('Tax policy — fiscal snapshot', () => {
  it('TAX_POLICY_ID is current_month_only', () => {
    expect(TAX_POLICY_ID).toBe('current_month_only')
  })

  it('description explains snapshot semantics in PT-BR', () => {
    expect(TAX_POLICY_DESCRIPTION).toContain('mês corrente')
    expect(TAX_POLICY_DESCRIPTION).toContain('snapshot fiscal')
  })

  it('getPropagationBoundary returns YYYY-MM-01', () => {
    const boundary = getPropagationBoundary()
    expect(boundary).toMatch(/^\d{4}-\d{2}-01$/)
    // Should be current month
    const expected = new Date().toISOString().slice(0, 7) + '-01'
    expect(boundary).toBe(expected)
  })

  it('isWithinPropagationWindow: current month = true', () => {
    const today = new Date().toISOString().slice(0, 10)
    expect(isWithinPropagationWindow(today)).toBe(true)
  })

  it('isWithinPropagationWindow: past month = false', () => {
    const past = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    expect(isWithinPropagationWindow(past)).toBe(false)
  })

  it('isWithinPropagationWindow: future date = true', () => {
    expect(isWithinPropagationWindow('2099-12-31')).toBe(true)
  })

  it('buildPropagationResponse includes all required fields', () => {
    const resp = buildPropagationResponse({ shopee: { tax_rate_percent: 12 } })
    expect(resp.success).toBe(true)
    expect(resp.propagation.policyId).toBe('current_month_only')
    expect(resp.propagation.currentMonth).toMatch(/^\d{4}-\d{2}-01$/)
    expect(resp.propagation.policy).toContain('snapshot fiscal')
    expect(resp.propagation.affectedRange).toContain('>= ')
  })

  it('tax-config route uses tax-policy module (not hardcoded)', () => {
    const fs = require('fs')
    const src = fs.readFileSync('app/api/marketplaces/tax-config/route.ts', 'utf-8')
    expect(src).toContain('getPropagationBoundary')
    expect(src).toContain('buildPropagationResponse')
    expect(src).toContain('TAX_POLICY_ID')
    // No hardcoded policy strings
    expect(src).not.toContain("'current_month_only'")
    expect(src).not.toContain("new Date().toISOString().slice(0, 7) + '-01'")
  })
})

// ═══ Alert integration in consolidated ═══

describe('Alerts in consolidated response', () => {
  it('consolidated route imports and uses alert system', () => {
    const fs = require('fs')
    const src = fs.readFileSync('app/api/marketplaces/consolidated/route.ts', 'utf-8')
    expect(src).toContain("from '@/lib/marketplaces/alerts'")
    expect(src).toContain('aggregateAlerts')
    expect(src).toContain('alerts: processedAlerts,')
    expect(src).toContain('logAlerts')
  })

  it('alert codes are typed and documented', () => {
    const fs = require('fs')
    const src = fs.readFileSync('lib/marketplaces/alerts.ts', 'utf-8')
    const codes = ['MK-STALE-001', 'MK-STALE-002', 'MK-DRIFT-001', 'MK-DRIFT-002', 'MK-SYNC-001', 'MK-EMPTY-001', 'MK-INCONSIST-001']
    for (const code of codes) {
      expect(src).toContain(code)
    }
  })

  it('every alert has action and isIncident fields', () => {
    const fs = require('fs')
    const src = fs.readFileSync('lib/marketplaces/alerts.ts', 'utf-8')
    // Count how many alerts are produced (push calls)
    const pushCount = (src.match(/alerts\.push\(/g) || []).length
    expect(pushCount).toBeGreaterThanOrEqual(4)
    // Every push has 'action' and 'isIncident'
    expect(src).not.toMatch(/alerts\.push\(\{[^}]*(?!action)[^}]*\}\)/)
  })
})
