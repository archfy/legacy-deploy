import { describe, it, expect } from 'vitest'
import { existsSync } from 'fs'
import { resolve } from 'path'

describe('MetricsTabs component', () => {
  it('components/metricas/MetricsTabs.tsx exists', () => {
    expect(existsSync(resolve(__dirname, '../../components/metricas/MetricsTabs.tsx'))).toBe(true)
  })
  it('exports MetricsTabs', async () => {
    const mod = await import('@/components/metricas/MetricsTabs')
    expect(typeof mod.MetricsTabs).toBe('function')
  })
})
