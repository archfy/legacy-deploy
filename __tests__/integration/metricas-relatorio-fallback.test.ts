// ═══════════════════════════════════════════════════════════════════════
// metricas-relatorio-fallback.test.ts
// BEHAVIORAL test: report payload construction + error shapes.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { buildReportPayload, REPORT_SYSTEM_PROMPT, prepareReportCampaigns } from '@/lib/performance/report'
import * as errors from '@/lib/performance/errors'

describe('Metricas relatorio fallback — behavioral', () => {
  it('buildReportPayload produces valid systemPrompt', () => {
    const result = buildReportPayload({ totals: { spend: 100, revenue: 500 } as never, funnel: [], campaigns: [], period: '30d' })
    expect(result.systemPrompt.length).toBeGreaterThan(100)
    expect(result.systemPrompt).toContain('analista')
  })

  it('buildReportPayload embeds totals in userMessage', () => {
    const result = buildReportPayload({ totals: { spend: 999, revenue: 3000 } as never, funnel: [], campaigns: [], period: '7d' })
    expect(result.userMessage).toContain('999')
    expect(result.userMessage).toContain('7d')
  })

  it('prepareReportCampaigns computes ROAS per campaign', () => {
    const camps = [{ name: 'C1', spend: 100, revenue: 300, clicks: 50, outbound_clicks: 40, conversions: 5 }]
    const prepared = prepareReportCampaigns(camps, true)
    expect(prepared[0].roas).toBe(3)
    expect(prepared[0].cpc).toBeCloseTo(2.5) // 100/40
    expect(prepared[0].cpr).toBe(20) // 100/5
  })

  it('prepareReportCampaigns limits output length', () => {
    const camps = Array.from({ length: 50 }, (_, i) => ({ name: `C${i}`, spend: 100, revenue: 200, clicks: 50, outbound_clicks: 40, conversions: 5 }))
    expect(prepareReportCampaigns(camps, true, 15).length).toBe(15)
    expect(prepareReportCampaigns(camps, true, 5).length).toBe(5)
  })

  it('REPORT_SYSTEM_PROMPT has benchmark references', () => {
    expect(REPORT_SYSTEM_PROMPT).toContain('ROAS')
    expect(REPORT_SYSTEM_PROMPT).toContain('Markdown')
  })

  it('PERF_DATA_002_REPORT_FAILED has correct shape for Anthropic failure', () => {
    expect(errors.PERF_DATA_002_REPORT_FAILED.code).toBe('PERF-DATA-002')
    expect(errors.PERF_DATA_002_REPORT_FAILED.retryable).toBe(true)
    expect(errors.PERF_DATA_002_REPORT_FAILED.userMessage).toContain('relatório')
  })
})
