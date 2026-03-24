import { describe, it, expect, vi } from 'vitest'
import {
  logMarketplace, logConsolidation, logHealthAssessment,
  logManualEntry, logTaxConfigChange, logInconsistency,
  logConsolidationError,
} from '@/lib/marketplaces/observability'

describe('Marketplace observability — logMarketplace', () => {
  it('returns structured entry with all fields', () => {
    const entry = logMarketplace('test_event', {
      marketplace: 'shopee',
      workspace_id: 'ws-1',
      message: 'Test message',
      data: { key: 'value' },
    })
    expect(entry.ts).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(entry.block).toBe('marketplaces')
    expect(entry.event).toBe('test_event')
    expect(entry.marketplace).toBe('shopee')
    expect(entry.workspace_id).toBe('ws-1')
    expect(entry.data?.key).toBe('value')
  })

  it('infers error level for error events', () => {
    expect(logMarketplace('consolidation_error').level).toBe('error')
    expect(logMarketplace('fetch_failed').level).toBe('error')
  })

  it('infers warn level for drift/stale events', () => {
    expect(logMarketplace('tax_drift').level).toBe('warn')
    expect(logMarketplace('data_stale').level).toBe('warn')
    expect(logMarketplace('inconsistency_detected').level).toBe('warn')
  })

  it('infers info level for normal events', () => {
    expect(logMarketplace('consolidation').level).toBe('info')
    expect(logMarketplace('manual_entry').level).toBe('info')
  })

  it('explicit level overrides inference', () => {
    expect(logMarketplace('consolidation', { level: 'error' }).level).toBe('error')
  })
})

describe('Marketplace observability — pre-built helpers', () => {
  it('logConsolidation includes marketplace count and period', () => {
    const entry = logConsolidation('ws-1', 5, '7d', { autoCount: 1, manualCount: 4 })
    expect(entry.event).toBe('consolidation')
    expect(entry.data?.marketplaceCount).toBe(5)
    expect(entry.data?.autoCount).toBe(1)
  })

  it('logHealthAssessment: fresh → info', () => {
    const entry = logHealthAssessment('ws-1', 'mercadolivre', 'fresh', 1)
    expect(entry.level).toBe('info')
    expect(entry.marketplace).toBe('mercadolivre')
    expect(entry.data?.completeness).toBe(1)
  })

  it('logHealthAssessment: stale → warn', () => {
    expect(logHealthAssessment('ws-1', 'shopee', 'stale', 0.5).level).toBe('warn')
  })

  it('logHealthAssessment: error → error', () => {
    expect(logHealthAssessment('ws-1', 'mercadolivre', 'error', 0).level).toBe('error')
  })

  it('logManualEntry includes marketplace and revenue', () => {
    const entry = logManualEntry('ws-1', 'shopee', '2025-03-15', 5000)
    expect(entry.event).toBe('manual_entry')
    expect(entry.data?.revenue).toBe(5000)
    expect(entry.marketplace).toBe('shopee')
  })

  it('logTaxConfigChange detects drift', () => {
    const drift = logTaxConfigChange('ws-1', 'shopee', 10, 15, 'tax_rate_percent')
    expect(drift.event).toBe('tax_drift')
    expect(drift.level).toBe('warn')
    expect(drift.data?.isDrift).toBe(true)
    expect(drift.data?.oldRate).toBe(10)
    expect(drift.data?.newRate).toBe(15)
  })

  it('logTaxConfigChange: no drift when new config', () => {
    const entry = logTaxConfigChange('ws-1', 'shopee', undefined, 12, 'tax_rate_percent')
    expect(entry.event).toBe('tax_config_updated')
    expect(entry.level).toBe('info')
    expect(entry.data?.isDrift).toBe(false)
  })

  it('logInconsistency is always warn', () => {
    const entry = logInconsistency('ws-1', 'mercadolivre', 'Manual data for auto marketplace')
    expect(entry.level).toBe('warn')
    expect(entry.event).toBe('inconsistency')
  })

  it('logConsolidationError is always error', () => {
    const entry = logConsolidationError('ws-1', 'Failed to aggregate')
    expect(entry.level).toBe('error')
  })
})

describe('Marketplace observability — JSON in production', () => {
  it('emits valid JSON in production', () => {
    const orig = process.env.NODE_ENV
    ;(process.env as Record<string, string>).NODE_ENV = 'production'

    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    logMarketplace('test', { marketplace: 'shopee', message: 'test' })

    expect(spy).toHaveBeenCalledOnce()
    const parsed = JSON.parse(spy.mock.calls[0][0] as string)
    expect(parsed.block).toBe('marketplaces')
    expect(parsed.event).toBe('test')

    spy.mockRestore()
    ;(process.env as Record<string, string>).NODE_ENV = orig
  })
})

describe('Marketplace observability — withTiming', () => {
  it('returns result and duration_ms', async () => {
    const { withTiming } = await import('@/lib/marketplaces/observability')
    const { result, duration_ms } = await withTiming(async () => {
      await new Promise(r => setTimeout(r, 50))
      return 42
    })
    expect(result).toBe(42)
    expect(duration_ms).toBeGreaterThanOrEqual(40)
    expect(duration_ms).toBeLessThan(500)
  })

  it('propagates errors', async () => {
    const { withTiming } = await import('@/lib/marketplaces/observability')
    await expect(withTiming(async () => { throw new Error('boom') })).rejects.toThrow('boom')
  })

  it('works with sync-like fast operations', async () => {
    const { withTiming } = await import('@/lib/marketplaces/observability')
    const { result, duration_ms } = await withTiming(async () => 'fast')
    expect(result).toBe('fast')
    expect(duration_ms).toBeGreaterThanOrEqual(0)
    expect(duration_ms).toBeLessThan(50)
  })
})
