import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import {
  isSuperAdminEmail,
  isAdminLike,
  isInternalLike,
  isInternalTeamManager,
  getAssignableInternalRoles,
  canAssignInternalRole,
  isVisibleInternalProfile,
} from '@/lib/super-admin'

// Super-admin email is now env-driven. Set it for tests.
beforeAll(() => { process.env.SUPER_ADMIN_EMAIL = 'super@xp.com' })
afterAll(() => { delete process.env.SUPER_ADMIN_EMAIL })

describe('isSuperAdminEmail', () => {
  it('matches the configured super admin email', () => {
    expect(isSuperAdminEmail('super@xp.com')).toBe(true)
  })

  it('is case-insensitive', () => {
    expect(isSuperAdminEmail('SUPER@XP.COM')).toBe(true)
    expect(isSuperAdminEmail('Super@Xp.Com')).toBe(true)
  })

  it('trims whitespace', () => {
    expect(isSuperAdminEmail('  super@xp.com  ')).toBe(true)
  })

  it('rejects other emails', () => {
    expect(isSuperAdminEmail('admin@brandlegacy.com')).toBe(false)
    expect(isSuperAdminEmail('')).toBe(false)
  })

  it('handles null/undefined', () => {
    expect(isSuperAdminEmail(null)).toBe(false)
    expect(isSuperAdminEmail(undefined)).toBe(false)
  })
})

describe('isAdminLike', () => {
  it('returns true for admin role', () => {
    expect(isAdminLike('admin', 'user@test.com')).toBe(true)
  })

  it('returns true for super admin email regardless of role', () => {
    expect(isAdminLike('student', 'super@xp.com')).toBe(true)
    expect(isAdminLike(null, 'super@xp.com')).toBe(true)
  })

  it('returns false for non-admin role and non-super email', () => {
    expect(isAdminLike('student', 'user@test.com')).toBe(false)
    expect(isAdminLike('mentor', 'user@test.com')).toBe(false)
  })
})

describe('isInternalLike', () => {
  it('returns true for internal roles', () => {
    expect(isInternalLike('admin', 'user@test.com')).toBe(true)
    expect(isInternalLike('cx', 'user@test.com')).toBe(true)
    expect(isInternalLike('financial', 'user@test.com')).toBe(true)
    expect(isInternalLike('mentor', 'user@test.com')).toBe(true)
  })

  it('returns false for student role', () => {
    expect(isInternalLike('student', 'user@test.com')).toBe(false)
  })

  it('returns true for super admin regardless of role', () => {
    expect(isInternalLike('student', 'super@xp.com')).toBe(true)
  })
})

describe('isInternalTeamManager', () => {
  it('super admin can always manage', () => {
    expect(isInternalTeamManager(null, 'super@xp.com')).toBe(true)
  })

  it('admin role can manage', () => {
    expect(isInternalTeamManager('admin', 'user@test.com')).toBe(true)
  })

  it('non-admin cannot manage', () => {
    expect(isInternalTeamManager('mentor', 'user@test.com')).toBe(false)
  })
})

describe('getAssignableInternalRoles', () => {
  it('super admin can assign all visible roles', () => {
    const roles = getAssignableInternalRoles(null, 'super@xp.com')
    expect(roles).toContain('admin')
    expect(roles).toContain('mentor')
    expect(roles).toContain('lideranca')
    expect(roles).toContain('cx')
    expect(roles).toContain('financeiro')
  })

  it('admin can assign a restricted set', () => {
    const roles = getAssignableInternalRoles('admin', 'user@test.com')
    expect(roles).toContain('mentor')
    expect(roles).not.toContain('admin')
  })

  it('non-manager gets empty list', () => {
    const roles = getAssignableInternalRoles('student', 'user@test.com')
    expect(roles).toHaveLength(0)
  })
})

describe('canAssignInternalRole', () => {
  it('super admin can assign any role', () => {
    expect(canAssignInternalRole(null, 'super@xp.com', 'admin')).toBe(true)
    expect(canAssignInternalRole(null, 'super@xp.com', 'financeiro')).toBe(true)
  })

  it('admin cannot assign admin role', () => {
    expect(canAssignInternalRole('admin', 'user@test.com', 'admin')).toBe(false)
    expect(canAssignInternalRole('admin', 'user@test.com', 'mentor')).toBe(true)
  })
})

describe('isVisibleInternalProfile', () => {
  it('super admin is hidden', () => {
    expect(isVisibleInternalProfile('super@xp.com')).toBe(false)
  })

  it('other emails are visible', () => {
    expect(isVisibleInternalProfile('admin@brandlegacy.com')).toBe(true)
  })
})
