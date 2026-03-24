import { describe, it, expect } from 'vitest'
import { existsSync } from 'fs'
import { resolve } from 'path'

describe('YampiMetricsPanel components', () => {
  it('components/metricas/YampiMetricsPanel.tsx exists', () => {
    expect(existsSync(resolve(__dirname, '../../components/metricas/YampiMetricsPanel.tsx'))).toBe(true)
  })
  it('exports YampiTopProducts, YampiByState, YampiByPayment', async () => {
    const mod = await import('@/components/metricas/YampiMetricsPanel')
    expect(typeof mod.YampiTopProducts).toBe('function')
    expect(typeof mod.YampiByState).toBe('function')
    expect(typeof mod.YampiByPayment).toBe('function')
  })
})
