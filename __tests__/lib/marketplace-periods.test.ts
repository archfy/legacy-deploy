// ═══════════════════════════════════════════════════════════════════════
// Period handling — getConsolidatedDateRange
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { getConsolidatedDateRange, toYMD, type ConsolidatedPeriod } from '@/lib/marketplaces/utils'

const today = toYMD(new Date())

describe('getConsolidatedDateRange — period equivalence', () => {
  it('mes_atual and month produce identical results', () => {
    const mesAtual = getConsolidatedDateRange('mes_atual')
    const month = getConsolidatedDateRange('month')
    expect(mesAtual).toEqual(month)
  })

  it('mes_atual starts at first of current month', () => {
    const { date_from, date_to } = getConsolidatedDateRange('mes_atual')
    expect(date_from).toBe(today.slice(0, 7) + '-01')
    expect(date_to).toBe(today)
  })
})

describe('getConsolidatedDateRange — all periods', () => {
  it('today returns same date for from and to', () => {
    const { date_from, date_to } = getConsolidatedDateRange('today')
    expect(date_from).toBe(today)
    expect(date_to).toBe(today)
  })

  it('yesterday returns previous day for both', () => {
    const { date_from, date_to } = getConsolidatedDateRange('yesterday')
    const y = new Date(); y.setDate(y.getDate() - 1)
    const yesterday = toYMD(y)
    expect(date_from).toBe(yesterday)
    expect(date_to).toBe(yesterday)
  })

  it.each(['7d', '14d', '30d', '90d'] as ConsolidatedPeriod[])('%s: date_from < date_to, span matches', (period) => {
    const { date_from, date_to } = getConsolidatedDateRange(period)
    expect(date_from < date_to).toBe(true)
    const days = Math.round((new Date(date_to).getTime() - new Date(date_from).getTime()) / (1000 * 60 * 60 * 24))
    const expected = parseInt(period.replace('d', ''))
    expect(days).toBe(expected)
  })

  it('custom passes through date_from and date_to', () => {
    const { date_from, date_to } = getConsolidatedDateRange('custom', '2025-01-01', '2025-06-30')
    expect(date_from).toBe('2025-01-01')
    expect(date_to).toBe('2025-06-30')
  })

  it('custom without dates falls back to 7d', () => {
    const { date_from, date_to } = getConsolidatedDateRange('custom')
    // Falls to DAYS_MAP default (7d)
    expect(date_from < date_to).toBe(true)
  })
})

describe('getConsolidatedDateRange — client/API alignment', () => {
  it('client uses same function as API (import from same module)', () => {
    const fs = require('fs')
    const client = fs.readFileSync('app/(student)/marketplaces/MarketplacesClient.tsx', 'utf-8')
    const api = fs.readFileSync('app/api/marketplaces/consolidated/route.ts', 'utf-8')

    expect(client).toContain("from '@/lib/marketplaces/utils'")
    expect(client).toContain('getConsolidatedDateRange')
    expect(api).toContain("from '@/lib/marketplaces/utils'")
    expect(api).toContain('getConsolidatedDateRange')

    // Client should NOT have its own getDateRange
    expect(client).not.toContain('function getDateRange')
  })
})
