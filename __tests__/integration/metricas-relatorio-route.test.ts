import { describe, it, expect } from 'vitest'
import { buildReportPayload, REPORT_SYSTEM_PROMPT, prepareReportCampaigns, type ReportInput } from '@/lib/performance/report'

describe('Metricas relatorio integration', () => {
  it('buildReportPayload produces systemPrompt and userMessage', () => {
    const input: ReportInput = { totals: { spend: 100, revenue: 500 } as ReportInput['totals'], funnel: [], campaigns: [], period: '30d' }
    const result = buildReportPayload(input)
    expect(result.systemPrompt).toContain('analista sênior')
    expect(result.userMessage).toContain('30d')
    expect(result.userMessage).toContain('"spend": 100')
  })
  it('REPORT_SYSTEM_PROMPT contains benchmarks', () => {
    expect(REPORT_SYSTEM_PROMPT).toContain('ROAS bom ≥3x')
    expect(REPORT_SYSTEM_PROMPT).toContain('Markdown puro')
  })
  it('prepareReportCampaigns limits to N', () => {
    const campaigns = Array.from({ length: 30 }, (_, i) => ({ name: `C${i}`, spend: 100, revenue: 200, clicks: 50, outbound_clicks: 40, conversions: 5 }))
    const result = prepareReportCampaigns(campaigns, true, 10)
    expect(result).toHaveLength(10)
    expect(result[0].roas).toBe(2)
  })
})
