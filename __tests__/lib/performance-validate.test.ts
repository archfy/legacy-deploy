// ═══════════════════════════════════════════════════════════════════════
// __tests__/lib/performance-validate.test.ts
// Runs __VALIDATE_PERFORMANCE_BLOCK__ and asserts zero failures.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { __VALIDATE_PERFORMANCE_BLOCK__ } from '@/lib/performance/validate'

describe('__VALIDATE_PERFORMANCE_BLOCK__ (structural validation)', () => {
  const { passed, failed, results } = __VALIDATE_PERFORMANCE_BLOCK__()

  it('has zero failures', () => {
    const failedResults = results.filter(r => !r.pass)
    if (failedResults.length > 0) {
      console.error('FAILED VALIDATIONS:', failedResults.map(r => `${r.code}: ${r.label} — ${r.detail}`))
    }
    expect(failed).toBe(0)
  })

  it('has at least 32 validations', () => {
    expect(passed + failed).toBeGreaterThanOrEqual(32)
  })

  // V01: Sources
  it('V01 — all data sources wired', () => {
    const v01 = results.filter(r => r.code.startsWith('V01'))
    expect(v01.length).toBeGreaterThanOrEqual(3)
    expect(v01.every(r => r.pass)).toBe(true)
  })

  // V05: checkPermission
  it('V05 — checkPermission in all 10 routes', () => {
    const v05 = results.filter(r => r.code.startsWith('V05'))
    expect(v05.length).toBe(10)
    expect(v05.every(r => r.pass)).toBe(true)
  })

  // V06: withTiming
  it('V06 — withTiming in all 10 routes', () => {
    const v06 = results.filter(r => r.code.startsWith('V06'))
    expect(v06.length).toBe(10)
    expect(v06.every(r => r.pass)).toBe(true)
  })

  // V07: Contracts
  it('V07 — contract files exist', () => {
    const v07 = results.filter(r => r.code.startsWith('V07'))
    expect(v07.length).toBe(3)
    expect(v07.every(r => r.pass)).toBe(true)
  })

  // V08: Errors
  it('V08 — error taxonomy complete', () => {
    const v08 = results.filter(r => r.code.startsWith('V08'))
    expect(v08.length).toBe(4)
    expect(v08.every(r => r.pass)).toBe(true)
  })

  // V09: Migration
  it('V09 — goals migration exists', () => {
    const v09 = results.filter(r => r.code.startsWith('V09'))
    expect(v09.length).toBe(1)
    expect(v09.every(r => r.pass)).toBe(true)
  })

  // V10: State model
  it('V10 — state model and persistence exist', () => {
    const v10 = results.filter(r => r.code.startsWith('V10'))
    expect(v10.length).toBe(3)
    expect(v10.every(r => r.pass)).toBe(true)
  })
})
