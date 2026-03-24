// ═══════════════════════════════════════════════════════════════════════
// [T04] __tests__/lib/integrations-lifecycle.test.ts
// ═══════════════════════════════════════════════════════════════════════
// ID:       T04
// ORIGEM:   Constituição Interna do Bloco de Integrações — Axiomas INT₇, OP₇
// DEPENDE:  L01, L02, L03, L04, L05, L06
// ESTADO:   FINAL
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { LIFECYCLE_PHASES, PROVIDER_IDS } from '@/lib/integrations/types'
import type { LifecyclePhase } from '@/lib/integrations/types'
import {
  LIFECYCLE_TRANSITIONS,
  LIFECYCLE_PHASE_METADATA,
  getLifecycleTransitions,
  getPhaseDescription,
  getPhaseOrder,
  getAllPhasesOrdered,
  getCleanupPolicy,
  getCleanupRulesForDisconnect,
  getReconnectInfo,
  getDeletedOnDisconnect,
  getPreservedOnDisconnect,
  getInvalidatedOnDisconnect,
} from '@/lib/integrations/lifecycle'
import { __VALIDATE_INTEGRATION_BLOCK__ } from '@/lib/integrations/validate'

// ────────────────────────────────────────────────────────
// §1  LIFECYCLE — 9 fases
// ────────────────────────────────────────────────────────

describe('Lifecycle — Phases', () => {
  const EXPECTED_PHASES: LifecyclePhase[] = [
    'connect', 'callback_authorize', 'configure', 'ready',
    'sync', 'diagnose', 'backfill', 'disconnect', 'reconnect',
  ]

  it('contém exatamente 9 fases', () => {
    expect(LIFECYCLE_PHASES).toHaveLength(9)
  })

  it.each(EXPECTED_PHASES)('fase %s está no enum', (phase) => {
    expect(LIFECYCLE_PHASES).toContain(phase)
  })

  it('zero fases inventadas', () => {
    const extra = LIFECYCLE_PHASES.filter(
      (p) => !EXPECTED_PHASES.includes(p),
    )
    expect(extra).toHaveLength(0)
  })
})

// ────────────────────────────────────────────────────────
// §2  LIFECYCLE METADATA
// ────────────────────────────────────────────────────────

describe('Lifecycle — Phase metadata', () => {
  it.each([...LIFECYCLE_PHASES])('%s tem metadata', (phase) => {
    const meta = LIFECYCLE_PHASE_METADATA[phase]
    expect(meta).toBeDefined()
    expect(meta.description).toBeTruthy()
    expect(meta.what_happens).toBeTruthy()
    expect(typeof meta.order).toBe('number')
  })

  it('ordens são únicas e sequenciais 1-9', () => {
    const orders = LIFECYCLE_PHASES.map((p) => LIFECYCLE_PHASE_METADATA[p].order)
    expect(new Set(orders).size).toBe(9)
    expect(Math.min(...orders)).toBe(1)
    expect(Math.max(...orders)).toBe(9)
  })

  it('getAllPhasesOrdered retorna 9 fases na ordem correta', () => {
    const ordered = getAllPhasesOrdered()
    expect(ordered).toHaveLength(9)
    expect(ordered[0]).toBe('connect')
    expect(ordered[8]).toBe('reconnect')
  })
})

// ────────────────────────────────────────────────────────
// §3  LIFECYCLE TRANSITIONS
// ────────────────────────────────────────────────────────

describe('Lifecycle — Transitions', () => {
  it('pelo menos 9 transições', () => {
    expect(LIFECYCLE_TRANSITIONS.length).toBeGreaterThanOrEqual(9)
  })

  it('cada transição tem from, to, trigger, status_after', () => {
    for (const t of LIFECYCLE_TRANSITIONS) {
      expect(LIFECYCLE_PHASES).toContain(t.from)
      expect(LIFECYCLE_PHASES).toContain(t.to)
      expect(t.trigger).toBeTruthy()
      expect(t.status_after).toBeTruthy()
    }
  })

  it('getLifecycleTransitions retorna as mesmas transições', () => {
    expect(getLifecycleTransitions()).toBe(LIFECYCLE_TRANSITIONS)
  })

  it('getPhaseDescription retorna string para cada fase', () => {
    for (const phase of LIFECYCLE_PHASES) {
      expect(getPhaseDescription(phase)).toBeTruthy()
    }
  })

  it('getPhaseOrder retorna número para cada fase', () => {
    for (const phase of LIFECYCLE_PHASES) {
      expect(typeof getPhaseOrder(phase)).toBe('number')
    }
  })
})

// ────────────────────────────────────────────────────────
// §4  CLEANUP POLICY — por provedor
// ────────────────────────────────────────────────────────

describe('Lifecycle — Cleanup Policy', () => {
  it.each([...PROVIDER_IDS])('%s tem cleanup policy', (pid) => {
    const policy = getCleanupPolicy(pid)
    expect(policy).toBeDefined()
    expect(policy.on_disconnect.length).toBeGreaterThan(0)
    expect(policy.on_reconnect).toBeDefined()
  })

  it.each([...PROVIDER_IDS])('%s tem disconnect rules com target e action', (pid) => {
    const rules = getCleanupRulesForDisconnect(pid)
    for (const rule of rules) {
      expect(rule.target).toBeTruthy()
      expect(['delete', 'preserve', 'invalidate', 'keep_as_history']).toContain(rule.action)
      expect(rule.description).toBeTruthy()
    }
  })

  it.each([...PROVIDER_IDS])('%s tem reconnect info', (pid) => {
    const info = getReconnectInfo(pid)
    expect(Array.isArray(info.restored)).toBe(true)
    expect(typeof info.requires_new_auth).toBe('boolean')
  })

  // ── Específicos ──

  it('meta_ads: disconnect apaga workspace_integrations e ads_metrics', () => {
    const deleted = getDeletedOnDisconnect('meta_ads')
    expect(deleted.some((t) => t.includes('workspace_integrations'))).toBe(true)
    expect(deleted.some((t) => t.includes('ads_metrics'))).toBe(true)
  })

  it('meta_ads: disconnect invalida tokens', () => {
    const invalidated = getInvalidatedOnDisconnect('meta_ads')
    expect(invalidated.some((t) => t.includes('access_token'))).toBe(true)
  })

  it('yampi: disconnect preserva yampi_orders como histórico', () => {
    const preserved = getPreservedOnDisconnect('yampi')
    expect(preserved.some((t) => t.includes('yampi_orders'))).toBe(true)
  })

  it('yampi: reconnect NÃO requer nova auth', () => {
    expect(getReconnectInfo('yampi').requires_new_auth).toBe(false)
  })

  it('mercadolivre: disconnect preserva ml_orders, ml_items, ml_claims como histórico', () => {
    const preserved = getPreservedOnDisconnect('mercadolivre')
    expect(preserved.some((t) => t.includes('ml_orders'))).toBe(true)
    expect(preserved.some((t) => t.includes('ml_items'))).toBe(true)
    expect(preserved.some((t) => t.includes('ml_claims'))).toBe(true)
  })

  it('mercadolivre: disconnect apaga ml_inventory', () => {
    const deleted = getDeletedOnDisconnect('mercadolivre')
    expect(deleted.some((t) => t.includes('ml_inventory'))).toBe(true)
  })

  it('mercadolivre: reconnect requer nova auth', () => {
    expect(getReconnectInfo('mercadolivre').requires_new_auth).toBe(true)
  })
})

// ────────────────────────────────────────────────────────
// §5  __VALIDATE_INTEGRATION_BLOCK__ — validação executável
// ────────────────────────────────────────────────────────

describe('__VALIDATE_INTEGRATION_BLOCK__', () => {
  it('executa sem erro', () => {
    expect(() => __VALIDATE_INTEGRATION_BLOCK__()).not.toThrow()
  })

  it('retorna resultado com passed, total, failures, checks', () => {
    const result = __VALIDATE_INTEGRATION_BLOCK__()
    expect(typeof result.passed).toBe('boolean')
    expect(typeof result.total).toBe('number')
    expect(typeof result.failures).toBe('number')
    expect(Array.isArray(result.checks)).toBe(true)
  })

  it('PASSA — 100% dos checks', () => {
    const result = __VALIDATE_INTEGRATION_BLOCK__()
    const failed = result.checks.filter((c) => !c.passed)
    if (failed.length > 0) {
      console.error('FAILED CHECKS:', failed.map((c) => `${c.id}: ${c.details ?? c.description}`))
    }
    expect(result.passed).toBe(true)
    expect(result.failures).toBe(0)
  })

  it('total de checks >= 50', () => {
    const result = __VALIDATE_INTEGRATION_BLOCK__()
    expect(result.total).toBeGreaterThanOrEqual(50)
  })
})
