// ═══════════════════════════════════════════════════════════════════════
// Observer Validate — proves __VALIDATE_OBSERVER_MODE__ exists, is async,
// and covers all required invariant modules.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'

// Mock Supabase to avoid real DB calls
const mockChain = {
  select: () => mockChain,
  eq: () => mockChain,
  limit: () => mockChain,
  single: () => Promise.resolve({ data: null, error: null }),
  from: () => mockChain,
}
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockChain }))
vi.mock('@/lib/super-admin', () => ({
  getSuperAdminEmail: () => 'super@xp.com',
  isSuperAdminEmail: (email: string) => email === 'super@xp.com',
}))
vi.spyOn(console, 'log').mockImplementation(() => {})
vi.spyOn(console, 'table').mockImplementation(() => {})

const { __VALIDATE_OBSERVER_MODE__ } = await import('@/lib/observer/validate')

const ROOT = resolve(__dirname, '..', '..')
const src = readFileSync(resolve(ROOT, 'lib/observer/validate.ts'), 'utf-8')

describe('__VALIDATE_OBSERVER_MODE__ — full observer validation', () => {
  it('is an async function', () => {
    expect(typeof __VALIDATE_OBSERVER_MODE__).toBe('function')
    const result = __VALIDATE_OBSERVER_MODE__()
    expect(result).toBeInstanceOf(Promise)
  })

  it('returns array of InvariantResult objects', async () => {
    const results = await __VALIDATE_OBSERVER_MODE__()
    expect(Array.isArray(results)).toBe(true)
    expect(results.length).toBeGreaterThan(0)
    for (const r of results) {
      expect(r).toHaveProperty('module')
      expect(r).toHaveProperty('description')
      expect(r).toHaveProperty('status')
    }
  })

  it('covers M01 Identity module', () => {
    expect(src).toContain("'M01'")
    expect(src).toContain('Root owner email is defined')
    expect(src).toContain('isSuperAdminEmail')
  })

  it('covers M02 Session module', () => {
    expect(src).toContain("'M02'")
    expect(src).toContain('observer_sessions table is accessible')
  })

  it('covers M04 Permissions module', () => {
    expect(src).toContain("'M04'")
    expect(src).toContain('resolveObserverPermissions')
  })

  it('covers M06 Mutation block module', () => {
    expect(src).toContain("'M06'")
    expect(src).toContain('isWriteMethod')
    expect(src).toContain('isObserverManagementRoute')
  })

  it('covers M07 Invisibility module', () => {
    expect(src).toContain("'M07'")
    expect(src).toContain('Root owner has zero workspace memberships')
  })

  it('covers M08 Audit module', () => {
    expect(src).toContain("'M08'")
    expect(src).toContain('observer_audit_log table is accessible')
  })

  it('sync invariants pass (M01, M04, M06)', async () => {
    const results = await __VALIDATE_OBSERVER_MODE__()
    const syncModules = results.filter(r => ['M01', 'M04', 'M06'].includes(r.module))
    for (const r of syncModules) {
      expect(r.status).toBe('✅')
    }
  })
})
