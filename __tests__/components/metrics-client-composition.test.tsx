import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8')

describe('MetricsClient composition (GAP 3)', () => {
  it('MetricsClient.tsx exists and is under 200 lines', () => {
    const path = resolve(ROOT, 'app/(student)/metricas/MetricsClient.tsx')
    expect(existsSync(path)).toBe(true)
    const lines = read('app/(student)/metricas/MetricsClient.tsx').split('\n').length
    expect(lines).toBeLessThan(200)
  })
  it('imports useMetricsDashboard hook', () => {
    const src = read('app/(student)/metricas/MetricsClient.tsx')
    expect(src).toContain('useMetricsDashboard')
  })
  it('imports MetricsTabs component', () => {
    const src = read('app/(student)/metricas/MetricsClient.tsx')
    expect(src).toContain('MetricsTabs')
  })
  it('imports AdsKpiGrid and YampiKpiGrid', () => {
    const src = read('app/(student)/metricas/MetricsClient.tsx')
    expect(src).toContain('AdsKpiGrid')
    expect(src).toContain('YampiKpiGrid')
  })
  it('imports chart panels', () => {
    const src = read('app/(student)/metricas/MetricsClient.tsx')
    expect(src).toContain('AdsChartPanel')
    expect(src).toContain('YampiChartPanel')
  })
  it('imports campaign table', () => {
    const src = read('app/(student)/metricas/MetricsClient.tsx')
    expect(src).toContain('MetricsCampaignTable')
  })
  it('imports YampiMetricsPanel subviews', () => {
    const src = read('app/(student)/metricas/MetricsClient.tsx')
    expect(src).toContain('YampiTopProducts')
  })
  it('does NOT contain inline aggregation logic', () => {
    const src = read('app/(student)/metricas/MetricsClient.tsx')
    expect(src).not.toContain('new Map<string, { date: string;')
    expect(src).not.toContain('filteredAds.reduce')
  })
})
