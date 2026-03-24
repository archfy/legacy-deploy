// @vitest-environment jsdom
// ═══════════════════════════════════════════════════════════════════════
// AggregateHealthBanner — render tests
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import AggregateHealthBanner from '@/app/(student)/marketplaces/AggregateHealthBanner'

describe('AggregateHealthBanner — render', () => {
  it('renders nothing for empty array', () => {
    const { container } = render(<AggregateHealthBanner health={[]} />)
    expect(container.innerHTML).toBe('')
  })

  it('renders nothing when all fresh', () => {
    const { container } = render(
      <AggregateHealthBanner health={[
        { status: 'fresh', severity: 'ok' },
        { status: 'fresh', severity: 'ok' },
      ]} />
    )
    expect(container.innerHTML).toBe('')
  })

  it('renders critical banner when any severity=critical', () => {
    render(
      <AggregateHealthBanner health={[
        { status: 'fresh', severity: 'ok' },
        { status: 'stale', severity: 'critical' },
      ]} />
    )
    expect(screen.getByText(/crítico/i)).toBeTruthy()
    expect(screen.getByText(/ação imediata/i)).toBeTruthy()
  })

  it('renders error banner when error but no critical', () => {
    render(
      <AggregateHealthBanner health={[
        { status: 'error', severity: 'warn' },
        { status: 'fresh', severity: 'ok' },
      ]} />
    )
    expect(screen.getByText(/erro de sincronização/i)).toBeTruthy()
  })

  it('renders stale banner when stale but no error/critical', () => {
    render(
      <AggregateHealthBanner health={[
        { status: 'stale', severity: 'warn' },
        { status: 'fresh', severity: 'ok' },
      ]} />
    )
    expect(screen.getByText(/desatualizados/i)).toBeTruthy()
  })

  it('renders empty banner when partial empty', () => {
    render(
      <AggregateHealthBanner health={[
        { status: 'empty', severity: 'warn' },
        { status: 'fresh', severity: 'ok' },
      ]} />
    )
    expect(screen.getByText(/sem dados/i)).toBeTruthy()
  })

  it('renders nothing when ALL are empty (not partial)', () => {
    const { container } = render(
      <AggregateHealthBanner health={[
        { status: 'empty', severity: 'warn' },
        { status: 'empty', severity: 'warn' },
      ]} />
    )
    // All empty = not partial, so no banner (emptyCount === health.length)
    expect(container.innerHTML).toBe('')
  })

  it('priority: critical > error > stale > empty', () => {
    render(
      <AggregateHealthBanner health={[
        { status: 'empty', severity: 'warn' },
        { status: 'stale', severity: 'warn' },
        { status: 'error', severity: 'warn' },
        { status: 'stale', severity: 'critical' },
      ]} />
    )
    // Critical takes priority over all others
    expect(screen.getByText(/crítico/i)).toBeTruthy()
  })
})
