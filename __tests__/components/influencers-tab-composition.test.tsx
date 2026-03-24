import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8')

describe('InfluencersTab composition (GAP 3)', () => {
  it('is under 200 lines', () => {
    const lines = read('app/(student)/metricas/InfluencersTab.tsx').split('\n').length
    expect(lines).toBeLessThan(200)
  })
  it('imports useInfluencersOps hook', () => {
    expect(read('app/(student)/metricas/InfluencersTab.tsx')).toContain('useInfluencersOps')
  })
  it('imports InfluencersToolbar', () => {
    expect(read('app/(student)/metricas/InfluencersTab.tsx')).toContain('InfluencersToolbar')
  })
  it('imports ConsolidatedView subcomponent', () => {
    expect(read('app/(student)/metricas/InfluencersTab.tsx')).toContain('InfluencersConsolidatedKpis')
  })
  it('imports TierView subcomponent', () => {
    expect(read('app/(student)/metricas/InfluencersTab.tsx')).toContain('InfluencersTierTable')
  })
  it('imports RankingView subcomponent', () => {
    expect(read('app/(student)/metricas/InfluencersTab.tsx')).toContain('InfluencersRankingView')
  })
  it('does NOT contain inline tierStats function', () => {
    expect(read('app/(student)/metricas/InfluencersTab.tsx')).not.toContain('function tierStats(')
  })
})
