import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8')

describe('PerformanceDashboardClient composition (GAP 3)', () => {
  it('is under 100 lines', () => {
    const lines = read('app/(student)/performance/PerformanceDashboardClient.tsx').split('\n').length
    expect(lines).toBeLessThan(100)
  })
  it('imports usePerformanceDashboard hook', () => {
    expect(read('app/(student)/performance/PerformanceDashboardClient.tsx')).toContain('usePerformanceDashboard')
  })
  it('imports PerformanceHeader', () => {
    expect(read('app/(student)/performance/PerformanceDashboardClient.tsx')).toContain('PerformanceHeader')
  })
  it('imports PerformanceKpiGrid', () => {
    expect(read('app/(student)/performance/PerformanceDashboardClient.tsx')).toContain('PerformanceKpiGrid')
  })
  it('imports SyncModal and GoalsModal', () => {
    const src = read('app/(student)/performance/PerformanceDashboardClient.tsx')
    expect(src).toContain('SyncModal')
    expect(src).toContain('GoalsModal')
  })
  it('imports InsightsPanel', () => {
    expect(read('app/(student)/performance/PerformanceDashboardClient.tsx')).toContain('PerformanceInsightsPanel')
  })
  it('does NOT contain inline getPace function', () => {
    expect(read('app/(student)/performance/PerformanceDashboardClient.tsx')).not.toContain('function getPace(currentVal')
  })
  it('does NOT contain inline GoalsModal component', () => {
    expect(read('app/(student)/performance/PerformanceDashboardClient.tsx')).not.toContain('function GoalsModal({')
  })
})
