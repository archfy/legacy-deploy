import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8')

describe('Performance routes — hardened (errors + permissions + timing)', () => {
  it('performance/metrics: checkPermission + withTiming + perfErrorResponse', () => {
    const src = read('app/api/performance/metrics/route.ts')
    expect(src).toContain("checkPermission(auth, 'midia_analytics.performance')")
    expect(src).toContain('withTiming')
    expect(src).toContain('perfErrorResponse')
    expect(src).toContain('PERF_AUTH_001_UNAUTHORIZED')
    expect(src).toContain('PERF_AUTH_002_FORBIDDEN')
    expect(src).toContain('PERF_DATA_006_RPC_FAILED')
    expect(src.split('\n').length).toBeLessThan(40)
  })

  it('metricas/relatorio: checkPermission + dependency gating + fallback', () => {
    const src = read('app/api/metricas/relatorio/route.ts')
    expect(src).toContain("checkPermission(auth, 'midia_analytics.performance')")
    expect(src).toContain('withTiming')
    expect(src).toContain('checkAnthropicReady')
    expect(src).toContain('generateFallbackReport')
    expect(src).toContain('PERF_DATA_005_REPORT_INPUT')
    expect(src).toContain('PERF_DEP_EVENTS')
  })
})
