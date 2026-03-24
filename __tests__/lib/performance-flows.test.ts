import { describe, it, expect } from 'vitest'
import { snapshotLoadPerformanceDashboard, snapshotGenerateReport, snapshotSyncGa4 } from '@/lib/performance/flows'
import type { Integration } from '@/lib/performance/dashboard'

const CONNECTED: Integration[] = [
  { provider: 'meta_ads', is_active: true, has_ga4: true, last_sync: '2026-03-22', last_ga4_sync: '2026-03-22' } as Integration,
]
const EMPTY: Integration[] = []

describe('Performance flow snapshots', () => {
  describe('snapshotLoadPerformanceDashboard', () => {
    it('canProceed when integrations exist and no fetch error', () => {
      const flow = snapshotLoadPerformanceDashboard({ integrations: CONNECTED, fetchFailed: false })
      expect(flow.canProceed).toBe(true)
      expect(flow.degraded).toBe(false)
    })

    it('cannot proceed when fetch failed', () => {
      const flow = snapshotLoadPerformanceDashboard({ integrations: CONNECTED, fetchFailed: true })
      expect(flow.canProceed).toBe(false)
      expect(flow.blockers.length).toBeGreaterThan(0)
    })

    it('cannot proceed when no integrations', () => {
      const flow = snapshotLoadPerformanceDashboard({ integrations: EMPTY, fetchFailed: false })
      expect(flow.canProceed).toBe(false)
    })
  })

  describe('snapshotGenerateReport', () => {
    it('canProceed when has data and spend', () => {
      const flow = snapshotGenerateReport({ hasData: true, hasSpendOrRevenue: true, anthropicLastFailed: false })
      expect(flow.canProceed).toBe(true)
    })

    it('cannot proceed when no data', () => {
      const flow = snapshotGenerateReport({ hasData: false, hasSpendOrRevenue: false, anthropicLastFailed: false })
      expect(flow.canProceed).toBe(false)
    })

    it('degrades when anthropic last failed', () => {
      const flow = snapshotGenerateReport({ hasData: true, hasSpendOrRevenue: true, anthropicLastFailed: true })
      expect(flow.canProceed).toBe(true)
      expect(flow.degraded).toBe(true)
      expect(flow.warnings.some(w => w.name === 'anthropic_report')).toBe(true)
    })

    it('canProceed but degraded means surface should show warning', () => {
      const flow = snapshotGenerateReport({ hasData: true, hasSpendOrRevenue: true, anthropicLastFailed: true })
      expect(flow.canProceed).toBe(true)
      expect(flow.degraded).toBe(true)
      expect(flow.warnings[0].error).toContain('fallback')
    })
  })

  describe('snapshotSyncGa4', () => {
    it('canProceed when GA4 integration exists', () => {
      const flow = snapshotSyncGa4({ integrations: CONNECTED, alreadySynced: false })
      expect(flow.canProceed).toBe(true)
    })

    it('cannot proceed when no GA4', () => {
      const flow = snapshotSyncGa4({ integrations: [{ provider: 'meta_ads', is_active: true, has_ga4: false } as Integration], alreadySynced: false })
      expect(flow.canProceed).toBe(false)
    })

    it('degrades when already synced', () => {
      const flow = snapshotSyncGa4({ integrations: CONNECTED, alreadySynced: true })
      expect(flow.degraded).toBe(true)
    })
  })
})
