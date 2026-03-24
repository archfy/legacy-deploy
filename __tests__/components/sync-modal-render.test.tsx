// ═══════════════════════════════════════════════════════════════════════
// __tests__/components/sync-modal-render.test.tsx
// Render tests for SyncModal using @testing-library/react + jsdom.
// @vitest-environment jsdom
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SyncModal } from '@/components/performance/SyncModal'
import type { Integration } from '@/lib/performance/dashboard'

// Mock observability + fetch
vi.mock('@/lib/performance/observability', () => ({
  logPerformance: vi.fn(() => ({ event: 'mock', service: 'mock', level: 'info', workspace_id: '' })),
}))

const INTEGRATIONS_ALL_CONNECTED: Integration[] = [
  { provider: 'meta_ads', is_active: true, has_ga4: false } as Integration,
  { provider: 'google_ads', is_active: true, has_ga4: false } as Integration,
  { provider: 'shopify', is_active: true, has_ga4: false } as Integration,
  { provider: 'yampi', is_active: true, has_ga4: false } as Integration,
]

const INTEGRATIONS_PARTIAL: Integration[] = [
  { provider: 'meta_ads', is_active: true, has_ga4: false } as Integration,
  { provider: 'yampi', is_active: true, has_ga4: false } as Integration,
]

const INTEGRATIONS_NONE: Integration[] = []

describe('SyncModal — render', () => {
  it('renders title and description', () => {
    render(<SyncModal workspaceId="ws-1" integrations={INTEGRATIONS_ALL_CONNECTED} onClose={vi.fn()} onSyncComplete={vi.fn()} />)

    expect(screen.getByText('Sincronizar Dados')).toBeTruthy()
    expect(screen.getByText(/Selecione as fontes/)).toBeTruthy()
  })

  it('renders all 4 source labels', () => {
    render(<SyncModal workspaceId="ws-1" integrations={INTEGRATIONS_ALL_CONNECTED} onClose={vi.fn()} onSyncComplete={vi.fn()} />)

    expect(screen.getByText('Meta Ads')).toBeTruthy()
    expect(screen.getByText('Google Ads')).toBeTruthy()
    expect(screen.getByText('Shopify')).toBeTruthy()
    expect(screen.getByText('Yampi')).toBeTruthy()
  })

  it('shows "Conectado" for active integrations', () => {
    render(<SyncModal workspaceId="ws-1" integrations={INTEGRATIONS_ALL_CONNECTED} onClose={vi.fn()} onSyncComplete={vi.fn()} />)

    const connected = screen.getAllByText('Conectado')
    expect(connected.length).toBeGreaterThanOrEqual(3) // meta, google, yampi (shopify shows "webhook")
  })

  it('shows "Não conectado" for missing integrations', () => {
    render(<SyncModal workspaceId="ws-1" integrations={INTEGRATIONS_PARTIAL} onClose={vi.fn()} onSyncComplete={vi.fn()} />)

    const disconnected = screen.getAllByText('Não conectado')
    expect(disconnected.length).toBeGreaterThanOrEqual(1) // google_ads + shopify
  })

  it('Shopify shows "Atualiza via webhook" instead of checkbox', () => {
    render(<SyncModal workspaceId="ws-1" integrations={INTEGRATIONS_ALL_CONNECTED} onClose={vi.fn()} onSyncComplete={vi.fn()} />)

    expect(screen.getByText(/via webhook/)).toBeTruthy()
  })

  it('connected non-webhook sources have checkboxes pre-checked', () => {
    render(<SyncModal workspaceId="ws-1" integrations={INTEGRATIONS_ALL_CONNECTED} onClose={vi.fn()} onSyncComplete={vi.fn()} />)

    const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[]
    const checked = checkboxes.filter(cb => cb.checked)
    // meta + google + yampi = 3 checked (shopify has no checkbox)
    expect(checked.length).toBe(3)
  })

  it('renders Fechar and Sincronizar buttons', () => {
    render(<SyncModal workspaceId="ws-1" integrations={INTEGRATIONS_ALL_CONNECTED} onClose={vi.fn()} onSyncComplete={vi.fn()} />)

    expect(screen.getByText('Fechar')).toBeTruthy()
    expect(screen.getByText('Sincronizar')).toBeTruthy()
  })

  it('calls onClose when Fechar is clicked', () => {
    const onClose = vi.fn()
    render(<SyncModal workspaceId="ws-1" integrations={INTEGRATIONS_ALL_CONNECTED} onClose={onClose} onSyncComplete={vi.fn()} />)

    fireEvent.click(screen.getByText('Fechar'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('Sincronizar button is disabled when no sources are selected', () => {
    render(<SyncModal workspaceId="ws-1" integrations={INTEGRATIONS_NONE} onClose={vi.fn()} onSyncComplete={vi.fn()} />)

    const syncBtn = screen.getByText('Sincronizar') as HTMLButtonElement
    expect(syncBtn.disabled).toBe(true)
  })

  it('unchecking all sources disables Sincronizar', () => {
    render(<SyncModal workspaceId="ws-1" integrations={INTEGRATIONS_ALL_CONNECTED} onClose={vi.fn()} onSyncComplete={vi.fn()} />)

    // Uncheck all 3
    const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[]
    checkboxes.forEach(cb => { if (cb.checked) fireEvent.click(cb) })

    const syncBtn = screen.getByText('Sincronizar') as HTMLButtonElement
    expect(syncBtn.disabled).toBe(true)
  })
})
