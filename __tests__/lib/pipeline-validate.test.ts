import { describe, it, expect } from 'vitest'
import { __VALIDATE_PIPELINE_BLOCK__ } from '@/lib/pipeline/validate'

describe('__VALIDATE_PIPELINE_BLOCK__', () => {
  const validation = __VALIDATE_PIPELINE_BLOCK__()

  it('passes completely', () => {
    const failed = validation.checks.filter(c => !c.passed)
    if (failed.length > 0) console.error('FAILED:', failed.map(c => `${c.id}: ${c.description}`))
    expect(validation.passed).toBe(true)
  })

  it('all core files exist (V01)', () => {
    const v01 = validation.checks.filter(c => c.id.startsWith('V01_'))
    expect(v01.length).toBeGreaterThanOrEqual(14)
    expect(v01.every(c => c.passed)).toBe(true)
  })

  it('all routes exist (V02)', () => {
    const v02 = validation.checks.filter(c => c.id.startsWith('V02_'))
    expect(v02.length).toBe(7)
    expect(v02.every(c => c.passed)).toBe(true)
  })

  it('all routes use checkPermission pipeline (V05)', () => {
    const v05 = validation.checks.filter(c => c.id.startsWith('V05_'))
    expect(v05.every(c => c.passed)).toBe(true)
  })

  it('all routes use withTiming (V06)', () => {
    const v06 = validation.checks.filter(c => c.id.startsWith('V06_'))
    expect(v06.every(c => c.passed)).toBe(true)
  })

  it('all interfaces exist (V07)', () => {
    const v07 = validation.checks.filter(c => c.id.startsWith('V07_IFACE'))
    expect(v07.length).toBe(5)
    expect(v07.every(c => c.passed)).toBe(true)
  })

  it('all schemas exist (V07)', () => {
    const v07 = validation.checks.filter(c => c.id.startsWith('V07_SCHEMA'))
    expect(v07.length).toBe(5)
    expect(v07.every(c => c.passed)).toBe(true)
  })

  it('migration tables + RLS (V10)', () => {
    expect(validation.checks.find(c => c.id === 'V10_MIGRATION')?.passed).toBe(true)
    expect(validation.checks.find(c => c.id === 'V10_RLS_ENABLE')?.passed).toBe(true)
    expect(validation.checks.find(c => c.id === 'V10_RLS_SERVICE_ROLE')?.passed).toBe(true)
    expect(validation.checks.find(c => c.id === 'V10_RLS_WS_MEMBER')?.passed).toBe(true)
  })

  it('feature key in permissions (V11)', () => {
    expect(validation.checks.find(c => c.id === 'V11_FEATURE_KEY')?.passed).toBe(true)
    expect(validation.checks.find(c => c.id === 'V11_ROUTE_MAP')?.passed).toBe(true)
  })

  it('N+1 fix present (V14)', () => {
    expect(validation.checks.find(c => c.id === 'V14_N1_FIX')?.passed).toBe(true)
  })

  it('no donor artifacts (V13)', () => {
    expect(validation.checks.find(c => c.id === 'V13_NO_DONOR')?.passed).toBe(true)
  })
})
