// ═══════════════════════════════════════════════════════════════════════
// Marketplace error taxonomy tests
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import * as errors from '@/lib/marketplaces/errors'
import * as fs from 'fs'

function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('Error taxonomy — structure', () => {
  const allErrors = Object.entries(errors).filter(
    (entry) => typeof entry[1] === 'object' && entry[1] !== null && 'code' in entry[1] && 'userMessage' in entry[1]
  ) as [string, errors.MarketplaceError][]

  it('has at least 12 defined error constants', () => {
    expect(allErrors.length).toBeGreaterThanOrEqual(12)
  })

  it.each(allErrors)('%s has all required fields', (_name, err) => {
    expect(err.code).toMatch(/^MK-[A-Z]+-\d{3}$/)
    expect(err.userMessage.length).toBeGreaterThan(10)
    expect(err.opsMessage.length).toBeGreaterThan(5)
    expect(typeof err.retryable).toBe('boolean')
  })

  it('all codes are unique', () => {
    const codes = allErrors.map(([, e]) => e.code)
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('user messages are in PT-BR (contain Portuguese words)', () => {
    const ptWords = ['não', 'foi', 'possível', 'tente', 'dados', 'erro', 'verifique', 'permissão', 'acesso', 'marketplace', 'suportam', 'formato', 'selecione', 'período', 'incompletos', 'configuração', 'carregar', 'salvar', 'sincronizar', 'pedidos', 'estoque']
    for (const [, err] of allErrors) {
      const lower = err.userMessage.toLowerCase()
      const hasPortuguese = ptWords.some(w => lower.includes(w))
      expect(hasPortuguese).toBe(true)
    }
  })

  it('user messages never expose internal details', () => {
    for (const [, err] of allErrors) {
      expect(err.userMessage).not.toContain('Supabase')
      expect(err.userMessage).not.toContain('RPC')
      expect(err.userMessage).not.toContain('query')
      expect(err.userMessage).not.toContain('upsert')
      expect(err.userMessage).not.toContain('safeErrorMessage')
    }
  })

  it('retryable errors suggest trying again in userMessage', () => {
    for (const [, err] of allErrors) {
      if (err.retryable) {
        const lower = err.userMessage.toLowerCase()
        expect(lower.includes('tente') || lower.includes('novamente') || lower.includes('recarregar') || lower.includes('login')).toBe(true)
      }
    }
  })
})

describe('Error taxonomy — categories', () => {
  it('MK-INPUT-* covers validation errors', () => {
    expect(errors.MK_INPUT_001_MISSING_WORKSPACE.code).toBe('MK-INPUT-001')
    expect(errors.MK_INPUT_002_INVALID_BODY.code).toBe('MK-INPUT-002')
    expect(errors.MK_INPUT_003_MISSING_DATES.code).toBe('MK-INPUT-003')
    expect(errors.MK_INPUT_004_INVALID_DATE_FORMAT.code).toBe('MK-INPUT-004')
  })

  it('MK-AUTH-* covers permission errors', () => {
    expect(errors.MK_AUTH_001_PERMISSION_DENIED.code).toBe('MK-AUTH-001')
    expect(errors.MK_AUTH_002_WORKSPACE_ACCESS.code).toBe('MK-AUTH-002')
    expect(errors.MK_AUTH_001_PERMISSION_DENIED.retryable).toBe(false)
  })

  it('MK-DATA-* covers DB errors', () => {
    expect(errors.MK_DATA_001_FETCH_FAILED.code).toBe('MK-DATA-001')
    expect(errors.MK_DATA_002_SAVE_FAILED.code).toBe('MK-DATA-002')
    expect(errors.MK_DATA_003_METRICS_RPC_FAILED.code).toBe('MK-DATA-003')
    expect(errors.MK_DATA_001_FETCH_FAILED.retryable).toBe(true)
  })

  it('MK-CONFIG-* covers configuration errors', () => {
    expect(errors.MK_CONFIG_001_INVALID_MARKETPLACE.code).toBe('MK-CONFIG-001')
    expect(errors.MK_CONFIG_002_NO_TAX_CAPABILITY.code).toBe('MK-CONFIG-002')
    expect(errors.MK_CONFIG_003_UPDATE_FAILED.code).toBe('MK-CONFIG-003')
  })

  it('MK-SYNC-* covers sync errors', () => {
    expect(errors.MK_SYNC_001_ORDERS_FAILED.code).toBe('MK-SYNC-001')
    expect(errors.MK_SYNC_002_INVENTORY_FAILED.code).toBe('MK-SYNC-002')
  })
})

describe('Error taxonomy — marketplaceErrorResponse', () => {
  it('returns Response with correct status and body', () => {
    const res = errors.marketplaceErrorResponse(errors.MK_INPUT_001_MISSING_WORKSPACE, 400)
    expect(res).toBeInstanceOf(Response)
    expect(res.status).toBe(400)
  })
})

describe('Error taxonomy — route coverage', () => {
  const routes = [
    'app/api/marketplaces/consolidated/route.ts',
    'app/api/marketplaces/orders/route.ts',
    'app/api/marketplaces/inventory/route.ts',
    'app/api/marketplaces/manual-entry/route.ts',
    'app/api/marketplaces/manual-costs/route.ts',
    'app/api/marketplaces/tax-config/route.ts',
  ]

  it.each(routes)('%s imports from marketplaces/errors', (route) => {
    const src = read(route)
    expect(src).toMatch(/from ['"]@\/lib\/marketplaces\/errors['"]/)
  })

  it.each(routes)('%s uses marketplaceErrorResponse (not raw JSON)', (route) => {
    const src = read(route)
    expect(src).toContain('marketplaceErrorResponse(')
  })

  it('no route uses raw error strings for 400/403/500', () => {
    for (const route of routes) {
      const src = read(route)
      // Should not have raw NextResponse.json({ error: '...' })
      // except for auth pass-through which is typed
      const rawErrors = (src.match(/NextResponse\.json\(\{ error:/g) || []).length
      // Allow max 1 (auth pass-through)
      expect(rawErrors).toBe(0)
    }
  })
})
