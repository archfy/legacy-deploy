// @vitest-environment jsdom
// ═══════════════════════════════════════════════════════════════════════
// DataQualityBanner — render tests
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import DataQualityBanner from '@/app/(student)/marketplaces/DataQualityBanner'

describe('DataQualityBanner — render', () => {
  it('renders nothing for fresh health', () => {
    const { container } = render(
      <DataQualityBanner health="fresh" subdomain="vendas" />
    )
    expect(container.innerHTML).toBe('')
  })

  it('renders nothing for null health', () => {
    const { container } = render(
      <DataQualityBanner health={null} subdomain="vendas" />
    )
    expect(container.innerHTML).toBe('')
  })

  it('renders stale banner with subdomain name', () => {
    render(
      <DataQualityBanner health="stale" subdomain="vendas" />
    )
    expect(screen.getByText(/dados de vendas/i)).toBeTruthy()
    expect(screen.getByText(/desatualizados/i)).toBeTruthy()
  })

  it('renders empty banner with sync prompt', () => {
    render(
      <DataQualityBanner health="empty" subdomain="estoque" />
    )
    expect(screen.getByText(/dado de estoque/i)).toBeTruthy()
    expect(screen.getByText(/sincronize/i)).toBeTruthy()
  })

  it('renders error banner', () => {
    render(
      <DataQualityBanner health="error" subdomain="vendas" />
    )
    expect(screen.getByText(/erro/i)).toBeTruthy()
    expect(screen.getByText(/problemas/i)).toBeTruthy()
  })

  it('shows sync button when onSync provided', () => {
    const onSync = vi.fn()
    render(
      <DataQualityBanner health="stale" subdomain="vendas" onSync={onSync} />
    )
    const button = screen.getByText('Atualizar agora')
    expect(button).toBeTruthy()
    fireEvent.click(button)
    expect(onSync).toHaveBeenCalledOnce()
  })

  it('does not show sync button without onSync', () => {
    render(
      <DataQualityBanner health="stale" subdomain="vendas" />
    )
    expect(screen.queryByText('Atualizar agora')).toBeNull()
  })

  it('disables button when syncing', () => {
    const onSync = vi.fn()
    render(
      <DataQualityBanner health="stale" subdomain="vendas" onSync={onSync} syncing />
    )
    const button = screen.getByText('Sincronizando...')
    expect(button).toBeTruthy()
    expect((button as HTMLButtonElement).disabled).toBe(true)
  })

  it('each health state uses correct CSS classes', () => {
    const { container: stale } = render(
      <DataQualityBanner health="stale" subdomain="vendas" />
    )
    expect(stale.innerHTML).toContain('yellow')

    const { container: error } = render(
      <DataQualityBanner health="error" subdomain="vendas" />
    )
    expect(error.innerHTML).toContain('red')
  })
})
