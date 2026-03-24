import { describe, it, expect } from 'vitest'
import { existsSync } from 'fs'
import { resolve } from 'path'

describe('Performance goals/gauge components', () => {
  it('GoalsModal exists', () => { expect(existsSync(resolve(__dirname, '../../components/performance/GoalsModal.tsx'))).toBe(true) })
  it('GaugePanel exists', () => { expect(existsSync(resolve(__dirname, '../../components/performance/PerformanceGaugePanel.tsx'))).toBe(true) })
  it('GoalsModal exports GoalsModal', async () => { const m = await import('@/components/performance/GoalsModal'); expect(typeof m.GoalsModal).toBe('function') })
})
