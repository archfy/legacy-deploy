// ═══════════════════════════════════════════════════════════════════════
// Creator Validate — proves __VALIDATE_CREATOR_BLOCK__ runs and passes
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { __VALIDATE_CREATOR_BLOCK__ } from '@/lib/creators/validate'

describe('__VALIDATE_CREATOR_BLOCK__ — full block validation', () => {
  const result = __VALIDATE_CREATOR_BLOCK__()

  it('returns block name creator-intelligence', () => {
    expect(result.block).toBe('creator-intelligence')
  })

  it('has no failed checks', () => {
    const failed = result.checks.filter(c => !c.passed)
    if (failed.length > 0) {
      console.error('Failed checks:', failed.map(c => `${c.id}: ${c.description}${c.details ? ` (${c.details})` : ''}`))
    }
    expect(failed.length).toBe(0)
  })

  it('passed = true', () => {
    expect(result.passed).toBe(true)
  })

  it('summary.failed = 0', () => {
    expect(result.summary.failed).toBe(0)
  })

  it('has at least 50 checks', () => {
    expect(result.summary.total).toBeGreaterThanOrEqual(50)
  })

  // Spot-check specific categories
  it('validates all core source files (V01)', () => {
    const v01 = result.checks.filter(c => c.id.startsWith('V01_'))
    expect(v01.length).toBeGreaterThanOrEqual(10)
    expect(v01.every(c => c.passed)).toBe(true)
  })

  it('validates all routes (V02)', () => {
    const v02 = result.checks.filter(c => c.id.startsWith('V02_'))
    expect(v02.length).toBe(6)
    expect(v02.every(c => c.passed)).toBe(true)
  })

  it('validates checkPermission on all routes (V05)', () => {
    const v05 = result.checks.filter(c => c.id.startsWith('V05_'))
    expect(v05.length).toBe(6)
    expect(v05.every(c => c.passed)).toBe(true)
  })

  it('validates RLS policies (V11)', () => {
    const rls = result.checks.filter(c => c.id.startsWith('V11_RLS'))
    expect(rls.length).toBeGreaterThanOrEqual(3)
    expect(rls.every(c => c.passed)).toBe(true)
  })

  it('validates no donor artifacts (V13)', () => {
    const v13 = result.checks.find(c => c.id === 'V13_NO_DONOR')
    expect(v13).toBeTruthy()
    expect(v13!.passed).toBe(true)
  })

  it('validates permissions system (V15)', () => {
    const v15 = result.checks.find(c => c.id === 'V15_PERM_TYPE')
    expect(v15).toBeTruthy()
    expect(v15!.passed).toBe(true)
  })
})
