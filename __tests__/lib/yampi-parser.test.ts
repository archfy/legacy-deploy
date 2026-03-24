import { describe, it, expect } from 'vitest'
import {
  normalizeStatus,
  aggregateOrdersToMetrics,
  PAID_STATUSES,
  CANCELLED_STATUSES,
} from '@/lib/yampi/parser'

describe('normalizeStatus', () => {
  it('maps Portuguese statuses correctly', () => {
    expect(normalizeStatus('aprovado')).toBe('paid')
    expect(normalizeStatus('pago')).toBe('paid')
    expect(normalizeStatus('faturado')).toBe('invoiced')
    expect(normalizeStatus('enviado')).toBe('shipped')
    expect(normalizeStatus('entregue')).toBe('delivered')
    expect(normalizeStatus('cancelado')).toBe('cancelled')
    expect(normalizeStatus('cancelado pelo cliente')).toBe('cancelled')
    expect(normalizeStatus('recusado')).toBe('cancelled')
    expect(normalizeStatus('reembolsado')).toBe('cancelled')
    expect(normalizeStatus('estornado')).toBe('cancelled')
    expect(normalizeStatus('em análise')).toBe('pending')
    expect(normalizeStatus('aguardando pagamento')).toBe('pending')
  })

  it('maps English statuses correctly', () => {
    expect(normalizeStatus('paid')).toBe('paid')
    expect(normalizeStatus('invoiced')).toBe('invoiced')
    expect(normalizeStatus('shipped')).toBe('shipped')
    expect(normalizeStatus('delivered')).toBe('delivered')
    expect(normalizeStatus('cancelled')).toBe('cancelled')
    expect(normalizeStatus('refused')).toBe('cancelled')
    expect(normalizeStatus('refunded')).toBe('cancelled')
  })

  it('is case-insensitive', () => {
    expect(normalizeStatus('APROVADO')).toBe('paid')
    expect(normalizeStatus('Faturado')).toBe('invoiced')
    expect(normalizeStatus('PAID')).toBe('paid')
  })

  it('trims whitespace', () => {
    expect(normalizeStatus('  aprovado  ')).toBe('paid')
  })

  it('defaults to pending for unknown statuses', () => {
    expect(normalizeStatus('some_unknown_status')).toBe('pending')
    expect(normalizeStatus('')).toBe('pending')
  })
})

describe('PAID_STATUSES / CANCELLED_STATUSES', () => {
  it('paid statuses are the expected set', () => {
    expect([...PAID_STATUSES]).toEqual(['paid', 'invoiced', 'shipped', 'delivered'])
  })

  it('cancelled statuses are the expected set', () => {
    expect([...CANCELLED_STATUSES]).toEqual(['cancelled', 'refused', 'refunded'])
  })

  it('paid and cancelled are disjoint', () => {
    for (const s of PAID_STATUSES) {
      expect(CANCELLED_STATUSES).not.toContain(s)
    }
  })
})

describe('aggregateOrdersToMetrics', () => {
  const WS = 'ws-test-123'

  it('aggregates paid orders into correct daily metrics', () => {
    const orders = [
      { date: '2025-01-10', status: 'paid', revenue: 100, payment_method: 'pix' },
      { date: '2025-01-10', status: 'paid', revenue: 200, payment_method: 'credit_card' },
      { date: '2025-01-10', status: 'cancelled', revenue: 50, payment_method: 'pix' },
    ]

    const metrics = aggregateOrdersToMetrics(orders, WS)
    expect(metrics).toHaveLength(1)

    const day = metrics[0]
    expect(day.date).toBe('2025-01-10')
    expect(day.workspace_id).toBe(WS)
    expect(day.revenue).toBe(300) // only paid orders
    expect(day.orders).toBe(2) // only paid orders
    expect(day.avg_ticket).toBe(150)
  })

  it('calculates checkout_conversion correctly', () => {
    const orders = [
      { date: '2025-01-10', status: 'paid', revenue: 100, payment_method: null },
      { date: '2025-01-10', status: 'pending', revenue: 50, payment_method: null },
      { date: '2025-01-10', status: 'cancelled', revenue: 30, payment_method: null },
      { date: '2025-01-10', status: 'shipped', revenue: 80, payment_method: null },
    ]

    const metrics = aggregateOrdersToMetrics(orders, WS)
    // 2 paid (paid + shipped) out of 4 total = 50%
    expect(metrics[0].checkout_conversion).toBe(50)
  })

  it('calculates pix_approval_rate correctly', () => {
    const orders = [
      { date: '2025-01-10', status: 'paid', revenue: 100, payment_method: 'pix' },
      { date: '2025-01-10', status: 'pending', revenue: 50, payment_method: 'pix' },
      { date: '2025-01-10', status: 'paid', revenue: 100, payment_method: 'credit_card' },
    ]

    const metrics = aggregateOrdersToMetrics(orders, WS)
    // 1 paid pix out of 2 total pix = 50%
    expect(metrics[0].pix_approval_rate).toBe(50)
  })

  it('calculates cancellation_rate correctly', () => {
    const orders = [
      { date: '2025-01-10', status: 'paid', revenue: 100, payment_method: null },
      { date: '2025-01-10', status: 'cancelled', revenue: 50, payment_method: null },
    ]

    const metrics = aggregateOrdersToMetrics(orders, WS)
    expect(metrics[0].cancellation_rate).toBe(50)
  })

  it('groups by date into separate rows', () => {
    const orders = [
      { date: '2025-01-10', status: 'paid', revenue: 100, payment_method: null },
      { date: '2025-01-11', status: 'paid', revenue: 200, payment_method: null },
    ]

    const metrics = aggregateOrdersToMetrics(orders, WS)
    expect(metrics).toHaveLength(2)
    expect(metrics.map(m => m.date).sort()).toEqual(['2025-01-10', '2025-01-11'])
  })

  it('handles empty orders array', () => {
    const metrics = aggregateOrdersToMetrics([], WS)
    expect(metrics).toHaveLength(0)
  })

  it('handles all cancelled orders', () => {
    const orders = [
      { date: '2025-01-10', status: 'cancelled', revenue: 100, payment_method: null },
      { date: '2025-01-10', status: 'cancelled', revenue: 200, payment_method: null },
    ]

    const metrics = aggregateOrdersToMetrics(orders, WS)
    expect(metrics[0].revenue).toBe(0)
    expect(metrics[0].orders).toBe(0)
    expect(metrics[0].avg_ticket).toBe(0)
    expect(metrics[0].cancellation_rate).toBe(100)
  })
})
