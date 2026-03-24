// ═══════════════════════════════════════════════════════════════════════
// [T01] __tests__/lib/integrations-registry.test.ts
// ═══════════════════════════════════════════════════════════════════════
// ID:       T01
// ORIGEM:   Constituição Interna do Bloco de Integrações — Axiomas INT₄, PF₁
// DEPENDE:  L01, L02
// ESTADO:   FINAL
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { PROVIDER_IDS } from '@/lib/integrations/types'
import type { ProviderId } from '@/lib/integrations/types'
import {
  PROVIDER_REGISTRY,
  getProvider,
  getAllProviders,
  getProviderIds,
  getProvidersByAuthMethod,
  getProviderDataTables,
  getProviderRoutes,
  isValidProviderId,
} from '@/lib/integrations/provider-registry'

// ────────────────────────────────────────────────────────
// §1  CATÁLOGO — 6 provedores exatos
// ────────────────────────────────────────────────────────

describe('Provider Registry — Catálogo', () => {
  const EXPECTED_PROVIDERS: ProviderId[] = [
    'meta_ads', 'google_ads', 'ga4', 'shopify', 'yampi', 'mercadolivre', 'tiktok_ads',
  ]

  it('contém exatamente 7 provedores', () => {
    expect(PROVIDER_IDS).toHaveLength(7)
  })

  it.each(EXPECTED_PROVIDERS)('provedor %s existe no PROVIDER_IDS', (pid) => {
    expect(PROVIDER_IDS).toContain(pid)
  })

  it.each(EXPECTED_PROVIDERS)('provedor %s existe no PROVIDER_REGISTRY', (pid) => {
    expect(PROVIDER_REGISTRY[pid]).toBeDefined()
    expect(PROVIDER_REGISTRY[pid].provider_id).toBe(pid)
  })

  it('zero provedores inventados', () => {
    const extra = PROVIDER_IDS.filter((id) => !EXPECTED_PROVIDERS.includes(id))
    expect(extra).toHaveLength(0)
  })

  it('zero provedores reais omitidos', () => {
    const missing = EXPECTED_PROVIDERS.filter((id) => !PROVIDER_IDS.includes(id))
    expect(missing).toHaveLength(0)
  })
})

// ────────────────────────────────────────────────────────
// §2  PROVIDER ENTRY — campos obrigatórios
// ────────────────────────────────────────────────────────

describe('Provider Registry — Campos obrigatórios', () => {
  it.each([...PROVIDER_IDS])('%s tem display_name', (pid) => {
    expect(getProvider(pid).display_name).toBeTruthy()
  })

  it.each([...PROVIDER_IDS])('%s tem auth_method válido', (pid) => {
    expect(['oauth', 'token', 'api_key']).toContain(getProvider(pid).auth_method)
  })

  it.each([...PROVIDER_IDS])('%s tem capabilities não vazio', (pid) => {
    expect(getProvider(pid).capabilities.length).toBeGreaterThan(0)
  })

  it.each([...PROVIDER_IDS])('%s tem status_default = not_connected', (pid) => {
    expect(getProvider(pid).status_default).toBe('not_connected')
  })

  it.each([...PROVIDER_IDS])('%s tem data_tables não vazio', (pid) => {
    expect(getProvider(pid).data_tables.length).toBeGreaterThan(0)
  })

  it.each([...PROVIDER_IDS])('%s tem routes não vazio', (pid) => {
    expect(getProvider(pid).routes.length).toBeGreaterThan(0)
  })

  it.each([...PROVIDER_IDS])('%s tem cleanup_policy com on_disconnect e on_reconnect', (pid) => {
    const cp = getProvider(pid).cleanup_policy
    expect(cp.on_disconnect.length).toBeGreaterThan(0)
    expect(cp.on_reconnect).toBeDefined()
    expect(typeof cp.on_reconnect.requires_new_auth).toBe('boolean')
  })
})

// ────────────────────────────────────────────────────────
// §3  AUTH METHODS — distribuição correta
// ────────────────────────────────────────────────────────

describe('Provider Registry — Auth methods', () => {
  it('meta_ads usa oauth', () => {
    expect(getProvider('meta_ads').auth_method).toBe('oauth')
  })

  it('google_ads usa oauth', () => {
    expect(getProvider('google_ads').auth_method).toBe('oauth')
  })

  it('ga4 usa oauth', () => {
    expect(getProvider('ga4').auth_method).toBe('oauth')
  })

  it('shopify usa token', () => {
    expect(getProvider('shopify').auth_method).toBe('token')
  })

  it('yampi usa api_key', () => {
    expect(getProvider('yampi').auth_method).toBe('api_key')
  })

  it('mercadolivre usa oauth', () => {
    expect(getProvider('mercadolivre').auth_method).toBe('oauth')
  })

  it('getProvidersByAuthMethod(oauth) retorna 5 provedores', () => {
    expect(getProvidersByAuthMethod('oauth')).toHaveLength(5)
  })

  it('getProvidersByAuthMethod(token) retorna 1 provedor', () => {
    expect(getProvidersByAuthMethod('token')).toHaveLength(1)
  })

  it('getProvidersByAuthMethod(api_key) retorna 1 provedor', () => {
    expect(getProvidersByAuthMethod('api_key')).toHaveLength(1)
  })
})

// ────────────────────────────────────────────────────────
// §4  QUERY FUNCTIONS
// ────────────────────────────────────────────────────────

describe('Provider Registry — Query functions', () => {
  it('getAllProviders retorna 7 entries', () => {
    expect(getAllProviders()).toHaveLength(7)
  })

  it('getProviderIds retorna PROVIDER_IDS', () => {
    expect(getProviderIds()).toEqual(PROVIDER_IDS)
  })

  it('getProviderDataTables(mercadolivre) inclui ml_orders', () => {
    expect(getProviderDataTables('mercadolivre')).toContain('ml_orders')
  })

  it('getProviderRoutes(yampi) tem pelo menos 5 rotas', () => {
    expect(getProviderRoutes('yampi').length).toBeGreaterThanOrEqual(5)
  })

  it('isValidProviderId aceita provedor válido', () => {
    expect(isValidProviderId('meta_ads')).toBe(true)
  })

  it('isValidProviderId rejeita provedor inventado', () => {
    expect(isValidProviderId('twitter_ads')).toBe(false)
  })
})
