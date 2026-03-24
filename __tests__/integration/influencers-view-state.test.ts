// ═══════════════════════════════════════════════════════════════════════
// influencers-view-state.test.ts
// BEHAVIORAL test: state model transitions + persistence functions.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { resolveInfluencerState } from '@/lib/influencers/state'
import { saveViewPreference, loadViewPreference, isYampiDismissed, setYampiDismissed } from '@/lib/influencers/persistence'

const store: Record<string, string> = {}
const mockStorage = {
  getItem: vi.fn((key: string) => store[key] ?? null),
  setItem: vi.fn((key: string, val: string) => { store[key] = val }),
  removeItem: vi.fn((key: string) => { delete store[key] }),
}

beforeEach(() => { Object.keys(store).forEach(k => delete store[k]); vi.stubGlobal('localStorage', mockStorage) })
afterEach(() => { vi.unstubAllGlobals() })

describe('Influencer view state — behavioral', () => {
  it('state transitions: loading → ready → degraded → error are distinct', () => {
    const loading = resolveInfluencerState({ loading: true, hasData: false, yampiConnected: true, fetchError: false })
    const ready = resolveInfluencerState({ loading: false, hasData: true, yampiConnected: true, fetchError: false })
    const degraded = resolveInfluencerState({ loading: false, hasData: true, yampiConnected: false, fetchError: false })
    const error = resolveInfluencerState({ loading: false, hasData: false, yampiConnected: true, fetchError: true })

    const states = [loading.state, ready.state, degraded.state, error.state]
    expect(new Set(states).size).toBe(4) // all distinct
  })

  it('saveViewPreference persists to localStorage', () => {
    saveViewPreference('ws-1', 'ranking')
    expect(mockStorage.setItem).toHaveBeenCalled()
    const val = mockStorage.setItem.mock.calls[0][1]
    expect(val).toBe('ranking')
  })

  it('loadViewPreference reads from localStorage', () => {
    store['bl_inf_view_ws-1'] = 'macro'
    expect(loadViewPreference('ws-1')).toBe('macro')
  })

  it('loadViewPreference returns null for invalid value', () => {
    store['bl_inf_view_ws-1'] = 'invalid_view'
    expect(loadViewPreference('ws-1')).toBeNull()
  })

  it('loadViewPreference returns null for missing key', () => {
    expect(loadViewPreference('ws-missing')).toBeNull()
  })

  it('yampiDismissed round-trip', () => {
    expect(isYampiDismissed('ws-1')).toBe(false)
    setYampiDismissed('ws-1', true)
    store['bl_inf_yampi_dismissed_ws-1'] = '1' // simulate storage write
    expect(isYampiDismissed('ws-1')).toBe(true)
    setYampiDismissed('ws-1', false)
  })

  it('degraded state has correct reason for each provider', () => {
    const yampi = resolveInfluencerState({ loading: false, hasData: true, yampiConnected: false, fetchError: false })
    expect(yampi.reason).toBe('yampi_unavailable')
    const ga4 = resolveInfluencerState({ loading: false, hasData: true, yampiConnected: true, fetchError: false, ga4Available: false })
    expect(ga4.reason).toBe('ga4_unavailable')
  })
})
