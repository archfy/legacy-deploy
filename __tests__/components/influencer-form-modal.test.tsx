import { describe, it, expect } from 'vitest'
import { existsSync } from 'fs'
import { resolve } from 'path'

describe('InfluencerFormModal steps (GAP 3)', () => {
  const formDir = resolve(__dirname, '../../components/influencers/forms')
  it('BasicStep exists', () => { expect(existsSync(resolve(formDir, 'InfluencerBasicStep.tsx'))).toBe(true) })
  it('CommercialStep exists', () => { expect(existsSync(resolve(formDir, 'InfluencerCommercialStep.tsx'))).toBe(true) })
  it('TrackingStep exists', () => { expect(existsSync(resolve(formDir, 'InfluencerTrackingStep.tsx'))).toBe(true) })
  it('ReviewStep exists', () => { expect(existsSync(resolve(formDir, 'InfluencerReviewStep.tsx'))).toBe(true) })
  it('BasicStep exports function', async () => { const m = await import('@/components/influencers/forms/InfluencerBasicStep'); expect(typeof m.InfluencerBasicStep).toBe('function') })
  it('ReviewStep exports function', async () => { const m = await import('@/components/influencers/forms/InfluencerReviewStep'); expect(typeof m.InfluencerReviewStep).toBe('function') })
})
