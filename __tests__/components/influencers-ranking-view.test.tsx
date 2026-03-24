import { describe, it, expect } from 'vitest'
import { existsSync } from 'fs'
import { resolve } from 'path'

describe('InfluencersRankingView', () => {
  it('exists', () => { expect(existsSync(resolve(__dirname, '../../components/influencers/InfluencersRankingView.tsx'))).toBe(true) })
  it('exports InfluencersRankingView', async () => { const m = await import('@/components/influencers/InfluencersRankingView'); expect(typeof m.InfluencersRankingView).toBe('function') })
})
