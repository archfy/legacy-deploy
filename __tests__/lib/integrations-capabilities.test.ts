// ═══════════════════════════════════════════════════════════════════════
// [T02] __tests__/lib/integrations-capabilities.test.ts
// ═══════════════════════════════════════════════════════════════════════
// ID:       T02
// ORIGEM:   Constituição Interna do Bloco de Integrações — Axiomas INT₂, INT₅
// DEPENDE:  L01, L02, L03
// ESTADO:   FINAL
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import {
  PROVIDER_IDS,
  REQUIRED_CAPABILITIES,
  OPTIONAL_CAPABILITIES,
  ALL_CAPABILITIES,
} from '@/lib/integrations/types'
import type {  RequiredCapability, OptionalCapability } from '@/lib/integrations/types'
import {
  CAPABILITY_MATRIX,
  hasCapability,
  getProviderCapabilities,
  getProvidersWithCapability,
  getMissingRequiredCapabilities,
  getOptionalCapabilitiesFor,
  validateRequiredCapabilities,
} from '@/lib/integrations/capabilities'

// ────────────────────────────────────────────────────────
// §1  CAPACIDADES OBRIGATÓRIAS — 4 caps × 7 provedores
// ────────────────────────────────────────────────────────

describe('Capabilities — Obrigatórias', () => {
  it('4 capacidades obrigatórias declaradas', () => {
    expect(REQUIRED_CAPABILITIES).toHaveLength(4)
  })

  it.each(['connect', 'disconnect', 'status_read', 'sync'] as RequiredCapability[])(
    '%s está em REQUIRED_CAPABILITIES',
    (cap) => {
      expect(REQUIRED_CAPABILITIES).toContain(cap)
    },
  )

  it.each([...PROVIDER_IDS])('%s possui todas as 4 capacidades obrigatórias', (pid) => {
    const missing = getMissingRequiredCapabilities(pid)
    expect(missing).toHaveLength(0)
  })

  it('validateRequiredCapabilities retorna zero violações', () => {
    expect(validateRequiredCapabilities()).toHaveLength(0)
  })
})

// ────────────────────────────────────────────────────────
// §2  CAPACIDADES OPCIONAIS — 10 declaradas
// ────────────────────────────────────────────────────────

describe('Capabilities — Opcionais', () => {
  const EXPECTED_OPTIONAL: OptionalCapability[] = [
    'oauth_callback', 'account_select', 'property_select',
    'webhook_ingest', 'aggregate', 'diagnostics',
    'backfill', 'inventory_sync', 'finance_sync', 'claims_sync',
  ]

  it('10 capacidades opcionais declaradas', () => {
    expect(OPTIONAL_CAPABILITIES).toHaveLength(10)
  })

  it.each(EXPECTED_OPTIONAL)('%s está em OPTIONAL_CAPABILITIES', (cap) => {
    expect(OPTIONAL_CAPABILITIES).toContain(cap)
  })

  it('ALL_CAPABILITIES = 4 obrigatórias + 10 opcionais = 14', () => {
    expect(ALL_CAPABILITIES).toHaveLength(14)
  })
})

// ────────────────────────────────────────────────────────
// §3  MATRIZ — completa, sem lacunas, valores booleanos
// ────────────────────────────────────────────────────────

describe('Capability Matrix — Completude', () => {
  it('matriz tem entry para cada provedor', () => {
    for (const pid of PROVIDER_IDS) {
      expect(CAPABILITY_MATRIX[pid]).toBeDefined()
    }
  })

  it('cada cell da matriz é booleana', () => {
    for (const pid of PROVIDER_IDS) {
      for (const cap of ALL_CAPABILITIES) {
        expect(typeof CAPABILITY_MATRIX[pid][cap]).toBe('boolean')
      }
    }
  })

  it('matriz tem 7 × 14 = 98 cells', () => {
    let count = 0
    for (const pid of PROVIDER_IDS) {
      for (const cap of ALL_CAPABILITIES) {
        if (typeof CAPABILITY_MATRIX[pid][cap] === 'boolean') count++
      }
    }
    expect(count).toBe(98)
  })
})

// ────────────────────────────────────────────────────────
// §4  MAPEAMENTO ESPECÍFICO POR PROVEDOR
// ────────────────────────────────────────────────────────

describe('Capability Matrix — Mapeamento por provedor', () => {
  it('meta_ads: oauth_callback ✅, account_select ✅', () => {
    expect(hasCapability('meta_ads', 'oauth_callback')).toBe(true)
    expect(hasCapability('meta_ads', 'account_select')).toBe(true)
  })

  it('google_ads: oauth_callback ✅, account_select ✅', () => {
    expect(hasCapability('google_ads', 'oauth_callback')).toBe(true)
    expect(hasCapability('google_ads', 'account_select')).toBe(true)
  })

  it('ga4: oauth_callback ✅, property_select ✅, account_select ❌', () => {
    expect(hasCapability('ga4', 'oauth_callback')).toBe(true)
    expect(hasCapability('ga4', 'property_select')).toBe(true)
    expect(hasCapability('ga4', 'account_select')).toBe(false)
  })

  it('shopify: apenas capacidades obrigatórias', () => {
    const optional = getOptionalCapabilitiesFor('shopify')
    expect(optional).toHaveLength(0)
  })

  it('yampi: webhook_ingest ✅, aggregate ✅, diagnostics ✅', () => {
    expect(hasCapability('yampi', 'webhook_ingest')).toBe(true)
    expect(hasCapability('yampi', 'aggregate')).toBe(true)
    expect(hasCapability('yampi', 'diagnostics')).toBe(true)
  })

  it('mercadolivre: oauth_callback ✅, webhook_ingest ✅, backfill ✅, inventory_sync ✅, finance_sync ✅, claims_sync ✅', () => {
    expect(hasCapability('mercadolivre', 'oauth_callback')).toBe(true)
    expect(hasCapability('mercadolivre', 'webhook_ingest')).toBe(true)
    expect(hasCapability('mercadolivre', 'backfill')).toBe(true)
    expect(hasCapability('mercadolivre', 'inventory_sync')).toBe(true)
    expect(hasCapability('mercadolivre', 'finance_sync')).toBe(true)
    expect(hasCapability('mercadolivre', 'claims_sync')).toBe(true)
  })
})

// ────────────────────────────────────────────────────────
// §5  QUERY FUNCTIONS
// ────────────────────────────────────────────────────────

describe('Capabilities — Query functions', () => {
  it('getProvidersWithCapability(backfill) retorna apenas mercadolivre', () => {
    expect(getProvidersWithCapability('backfill')).toEqual(['mercadolivre'])
  })

  it('getProvidersWithCapability(oauth_callback) retorna 5 provedores', () => {
    expect(getProvidersWithCapability('oauth_callback')).toHaveLength(5)
  })

  it('getProvidersWithCapability(connect) retorna todos os 7', () => {
    expect(getProvidersWithCapability('connect')).toHaveLength(7)
  })

  it('getProviderCapabilities inclui obrigatórias para cada provedor', () => {
    for (const pid of PROVIDER_IDS) {
      const caps = getProviderCapabilities(pid)
      for (const req of REQUIRED_CAPABILITIES) {
        expect(caps).toContain(req)
      }
    }
  })
})
