import { describe, it, expect } from 'vitest'
import { generateFallbackReport, buildReportPayload, type ReportInput } from '@/lib/performance/report'
import { checkAnthropicReady } from '@/lib/performance/dependencies'
import * as errors from '@/lib/performance/errors'

const SAMPLE_INPUT: ReportInput = {
  totals: { spend: 50000, revenue: 200000 } as ReportInput['totals'],
  funnel: [], campaigns: [{ name: 'Camp A', spend: 30000, revenue: 150000, roas: 5, cpr: 60, cpc: 2.5, conversions: 500 }],
  period: '30d',
}

describe('Anthropic degradation (GAP F2)', () => {
  it('checkAnthropicReady returns not_configured when env var missing', () => {
    const original = process.env.ANTHROPIC_API_KEY
    delete process.env.ANTHROPIC_API_KEY
    const dep = checkAnthropicReady()
    expect(dep.state).toBe('not_configured')
    expect(dep.error).toContain('ANTHROPIC_API_KEY')
    process.env.ANTHROPIC_API_KEY = original
  })

  it('checkAnthropicReady returns ready when env var set', () => {
    const original = process.env.ANTHROPIC_API_KEY
    process.env.ANTHROPIC_API_KEY = 'sk-test'
    const dep = checkAnthropicReady()
    expect(dep.state).toBe('ready')
    process.env.ANTHROPIC_API_KEY = original
  })

  it('generateFallbackReport produces valid markdown with data', () => {
    const result = generateFallbackReport(SAMPLE_INPUT)
    expect(result.fallback).toBe(true)
    expect(result.reason).toBe('report_unavailable_provider')
    expect(result.report).toContain('Resumo Quantitativo')
    expect(result.report).toContain('200')
    expect(result.report).toContain('50')
  })

  it('generateFallbackReport includes campaign table when campaigns exist', () => {
    const result = generateFallbackReport(SAMPLE_INPUT)
    expect(result.report).toContain('Camp A')
    expect(result.report).toContain('Top Campanhas')
  })

  it('generateFallbackReport works with zero data', () => {
    const empty: ReportInput = { totals: {} as ReportInput['totals'], funnel: [], campaigns: [], period: '7d' }
    const result = generateFallbackReport(empty)
    expect(result.fallback).toBe(true)
    expect(result.report).toContain('7d')
    expect(result.report).not.toContain('Top Campanhas')
  })

  it('buildReportPayload still works for the happy path', () => {
    const result = buildReportPayload(SAMPLE_INPUT)
    expect(result.systemPrompt.length).toBeGreaterThan(100)
    expect(result.userMessage).toContain('30d')
  })

  it('PERF_DATA_004_REPORT_PROVIDER has correct shape', () => {
    expect(errors.PERF_DATA_004_REPORT_PROVIDER.code).toBe('PERF-DATA-004')
    expect(errors.PERF_DATA_004_REPORT_PROVIDER.retryable).toBe(true)
  })

  it('PERF_DATA_005_REPORT_INPUT is not retryable', () => {
    expect(errors.PERF_DATA_005_REPORT_INPUT.retryable).toBe(false)
  })

  it('perfEnvelope produces complete Block3ErrorEnvelope', () => {
    const env = errors.perfEnvelope(errors.PERF_DATA_004_REPORT_PROVIDER, 'report_unavailable_provider', { dependency: 'anthropic_report', degraded: true })
    expect(env.ok).toBe(false)
    expect(env.domain).toBe('performance')
    expect(env.code).toBe('PERF-DATA-004')
    expect(env.reason_code).toBe('report_unavailable_provider')
    expect(env.dependency).toBe('anthropic_report')
    expect(env.retryable).toBe(true)
    expect(env.degraded).toBe(true)
  })
})
