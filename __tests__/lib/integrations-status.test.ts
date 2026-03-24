// ═══════════════════════════════════════════════════════════════════════
// [T03] __tests__/lib/integrations-status.test.ts
// ═══════════════════════════════════════════════════════════════════════
// ID:       T03
// ORIGEM:   Constituição Interna do Bloco de Integrações — Axioma INT₆
// DEPENDE:  L01, L04
// ESTADO:   FINAL
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { INTEGRATION_STATUSES } from '@/lib/integrations/types'
import type { IntegrationStatus } from '@/lib/integrations/types'
import {
  STATUS_METADATA,
  VALID_TRANSITIONS,
  isValidStatus,
  canTransition,
  getStatusLabel,
  getStatusSeverity,
  getValidNextStatuses,
  getStatusDescription,
  getStatusUserAction,
} from '@/lib/integrations/status-model'

// ────────────────────────────────────────────────────────
// §1  ENUM — 10 estados exatos
// ────────────────────────────────────────────────────────

describe('Status Model — Enum', () => {
  const EXPECTED_STATUSES: IntegrationStatus[] = [
    'not_connected',
    'connected_unconfigured',
    'connected_ready',
    'token_expired',
    'sync_in_progress',
    'sync_ok',
    'sync_error_transient',
    'sync_error_permanent',
    'webhook_only',
    'disabled',
  ]

  it('contém exatamente 10 estados', () => {
    expect(INTEGRATION_STATUSES).toHaveLength(10)
  })

  it.each(EXPECTED_STATUSES)('%s está no enum', (status) => {
    expect(INTEGRATION_STATUSES).toContain(status)
  })

  it('zero estados inventados', () => {
    const extra = INTEGRATION_STATUSES.filter(
      (s) => !EXPECTED_STATUSES.includes(s),
    )
    expect(extra).toHaveLength(0)
  })
})

// ────────────────────────────────────────────────────────
// §2  METADATA — cada estado tem label, severity, description
// ────────────────────────────────────────────────────────

describe('Status Model — Metadata', () => {
  it.each([...INTEGRATION_STATUSES])('%s tem metadata', (status) => {
    const meta = STATUS_METADATA[status]
    expect(meta).toBeDefined()
    expect(meta.label).toBeTruthy()
    expect(meta.severity).toBeTruthy()
    expect(meta.description).toBeTruthy()
    expect(meta.user_action).toBeTruthy()
  })

  it('severities são valores válidos', () => {
    const validSeverities = ['neutral', 'info', 'success', 'warning', 'error']
    for (const status of INTEGRATION_STATUSES) {
      expect(validSeverities).toContain(STATUS_METADATA[status].severity)
    }
  })
})

// ────────────────────────────────────────────────────────
// §3  TRANSITIONS — cada estado tem transições definidas
// ────────────────────────────────────────────────────────

describe('Status Model — Transitions', () => {
  it.each([...INTEGRATION_STATUSES])('%s tem transições definidas', (status) => {
    expect(VALID_TRANSITIONS[status]).toBeDefined()
    expect(Array.isArray(VALID_TRANSITIONS[status])).toBe(true)
  })

  it('todas as transições apontam para estados válidos', () => {
    for (const status of INTEGRATION_STATUSES) {
      for (const target of VALID_TRANSITIONS[status]) {
        expect(INTEGRATION_STATUSES).toContain(target)
      }
    }
  })

  it('not_connected pode ir para connected_unconfigured', () => {
    expect(canTransition('not_connected', 'connected_unconfigured')).toBe(true)
  })

  it('not_connected pode ir para connected_ready', () => {
    expect(canTransition('not_connected', 'connected_ready')).toBe(true)
  })

  it('connected_ready pode ir para sync_in_progress', () => {
    expect(canTransition('connected_ready', 'sync_in_progress')).toBe(true)
  })

  it('sync_in_progress pode ir para sync_ok', () => {
    expect(canTransition('sync_in_progress', 'sync_ok')).toBe(true)
  })

  it('sync_in_progress pode ir para sync_error_transient', () => {
    expect(canTransition('sync_in_progress', 'sync_error_transient')).toBe(true)
  })

  it('sync_in_progress pode ir para sync_error_permanent', () => {
    expect(canTransition('sync_in_progress', 'sync_error_permanent')).toBe(true)
  })

  it('sync_in_progress pode ir para token_expired', () => {
    expect(canTransition('sync_in_progress', 'token_expired')).toBe(true)
  })

  it('token_expired pode voltar para connected_ready', () => {
    expect(canTransition('token_expired', 'connected_ready')).toBe(true)
  })

  it('disabled pode ir para connected_ready ou not_connected', () => {
    expect(canTransition('disabled', 'connected_ready')).toBe(true)
    expect(canTransition('disabled', 'not_connected')).toBe(true)
  })
})

// ────────────────────────────────────────────────────────
// §4  QUERY FUNCTIONS
// ────────────────────────────────────────────────────────

describe('Status Model — Query functions', () => {
  it('isValidStatus aceita status válido', () => {
    expect(isValidStatus('sync_ok')).toBe(true)
  })

  it('isValidStatus rejeita status inventado', () => {
    expect(isValidStatus('syncing')).toBe(false)
    expect(isValidStatus('active')).toBe(false)
    expect(isValidStatus('')).toBe(false)
  })

  it('getStatusLabel retorna string não vazia', () => {
    expect(getStatusLabel('not_connected')).toBeTruthy()
  })

  it('getStatusSeverity retorna severity válida', () => {
    expect(['neutral', 'info', 'success', 'warning', 'error']).toContain(
      getStatusSeverity('token_expired'),
    )
  })

  it('getValidNextStatuses retorna array', () => {
    const next = getValidNextStatuses('connected_ready')
    expect(Array.isArray(next)).toBe(true)
    expect(next.length).toBeGreaterThan(0)
  })

  it('getStatusDescription retorna string não vazia', () => {
    expect(getStatusDescription('sync_error_transient')).toBeTruthy()
  })

  it('getStatusUserAction retorna string não vazia', () => {
    expect(getStatusUserAction('token_expired')).toBeTruthy()
  })
})
