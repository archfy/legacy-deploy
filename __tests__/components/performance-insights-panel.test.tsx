import { describe, it, expect } from 'vitest'
import { existsSync } from 'fs'
import { resolve } from 'path'

describe('PerformanceInsightsPanel', () => {
  it('exists', () => { expect(existsSync(resolve(__dirname, '../../components/performance/PerformanceInsightsPanel.tsx'))).toBe(true) })
  it('exports PerformanceInsightsPanel', async () => { const m = await import('@/components/performance/PerformanceInsightsPanel'); expect(typeof m.PerformanceInsightsPanel).toBe('function') })
})
