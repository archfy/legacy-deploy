import { describe, it, expect } from 'vitest'
import { snapshotLoadInfluencerPerformance, snapshotFetchGa4Attribution, snapshotCreateCoupon, snapshotPreviewOrders } from '@/lib/influencers/flows'

describe('Influencer flow snapshots', () => {
  describe('snapshotLoadInfluencerPerformance', () => {
    it('canProceed when yampi connected, no error', () => {
      const flow = snapshotLoadInfluencerPerformance({ yampiConnected: true, fetchFailed: false })
      expect(flow.canProceed).toBe(true)
    })

    it('cannot proceed when fetch failed', () => {
      const flow = snapshotLoadInfluencerPerformance({ yampiConnected: true, fetchFailed: true })
      expect(flow.canProceed).toBe(false)
    })

    it('degrades when yampi not connected (optional dep)', () => {
      const flow = snapshotLoadInfluencerPerformance({ yampiConnected: false, fetchFailed: false })
      // yampi is optional for loading performance — should still proceed
      expect(flow.canProceed).toBe(true)
    })
  })

  describe('snapshotFetchGa4Attribution', () => {
    it('canProceed when GA4 configured and has UTM', () => {
      const flow = snapshotFetchGa4Attribution({ hasGa4Integration: true, hasUtmSources: true, ga4LastFailed: false })
      expect(flow.canProceed).toBe(true)
    })

    it('cannot proceed when no UTM sources', () => {
      const flow = snapshotFetchGa4Attribution({ hasGa4Integration: true, hasUtmSources: false, ga4LastFailed: false })
      expect(flow.canProceed).toBe(false)
    })

    it('degrades when ga4 last failed', () => {
      const flow = snapshotFetchGa4Attribution({ hasGa4Integration: true, hasUtmSources: true, ga4LastFailed: true })
      expect(flow.degraded).toBe(true)
    })

    it('cannot proceed when no GA4 integration', () => {
      const flow = snapshotFetchGa4Attribution({ hasGa4Integration: false, hasUtmSources: true, ga4LastFailed: false })
      expect(flow.canProceed).toBe(false)
    })
  })

  describe('snapshotCreateCoupon', () => {
    it('canProceed when yampi connected and no prior failure', () => {
      const flow = snapshotCreateCoupon({ yampiConnected: true, yampiLastFailed: false })
      expect(flow.canProceed).toBe(true)
    })

    it('cannot proceed when yampi disconnected', () => {
      const flow = snapshotCreateCoupon({ yampiConnected: false, yampiLastFailed: false })
      expect(flow.canProceed).toBe(false)
    })

    it('degrades when yampi last failed', () => {
      const flow = snapshotCreateCoupon({ yampiConnected: true, yampiLastFailed: true })
      expect(flow.degraded).toBe(true)
    })
  })

  describe('snapshotPreviewOrders', () => {
    it('canProceed when yampi connected', () => {
      expect(snapshotPreviewOrders({ yampiConnected: true }).canProceed).toBe(true)
    })

    it('cannot proceed when yampi disconnected', () => {
      expect(snapshotPreviewOrders({ yampiConnected: false }).canProceed).toBe(false)
    })
  })
})
