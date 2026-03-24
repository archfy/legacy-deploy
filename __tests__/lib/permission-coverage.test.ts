// ═══════════════════════════════════════════════════════════════════════
// __tests__/lib/permission-coverage.test.ts
// Proves every route with verifyWorkspaceAccess also has checkPermission.
// No authenticated route may skip granular permission checks.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { execSync } from 'child_process'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')

function grepFiles(pattern: string, path: string): string[] {
  try {
    return execSync(`grep -rln "${pattern}" --include="*.ts" ${path}`, { cwd: ROOT, encoding: 'utf-8', timeout: 10000 }).trim().split('\n').filter(Boolean)
  } catch { return [] }
}

describe('Permission coverage — every auth route has checkPermission', () => {
  const authRoutes = grepFiles('verifyWorkspaceAccess', 'app/api/').sort()
  const permRoutes = grepFiles('checkPermission', 'app/api/').sort()

  it('identifies auth routes (should be 70+)', () => {
    expect(authRoutes.length).toBeGreaterThanOrEqual(70)
  })

  it('every auth route also has checkPermission', () => {
    const permSet = new Set(permRoutes)
    const missing = authRoutes.filter(r => !permSet.has(r))
    if (missing.length > 0) console.error('ROUTES MISSING checkPermission:', missing)
    expect(missing).toHaveLength(0)
  })

  it('social routes use social_listening permission', () => {
    const socialRoutes = authRoutes.filter(r => r.includes('/social/'))
    for (const r of socialRoutes) {
      const src = readFileSync(resolve(ROOT, r), 'utf-8')
      expect(src).toContain("checkPermission(auth, 'social_listening')")
    }
  })

  it('integration routes use integracoes permission', () => {
    const integrationRoutes = authRoutes.filter(r => r.includes('/integrations/') && !r.includes('callback') && !r.includes('webhook'))
    for (const r of integrationRoutes) {
      const src = readFileSync(resolve(ROOT, r), 'utf-8')
      expect(src).toContain("checkPermission(auth, 'integracoes')")
    }
  })

  it('marketplace routes use marketplaces permission', () => {
    const mpRoutes = authRoutes.filter(r => r.includes('/marketplaces/'))
    for (const r of mpRoutes) {
      const src = readFileSync(resolve(ROOT, r), 'utf-8')
      expect(src).toContain("checkPermission(auth, 'marketplaces')")
    }
  })

  it('social_listening exists in PermissionsMap', () => {
    const perms = readFileSync(resolve(ROOT, 'lib/permissions.ts'), 'utf-8')
    expect(perms).toContain('social_listening: boolean')
  })

  it('collaborator has social_listening: false', () => {
    const perms = readFileSync(resolve(ROOT, 'lib/permissions.ts'), 'utf-8')
    const collabBlock = perms.slice(perms.indexOf('COLLABORATOR_PERMISSIONS'), perms.indexOf('MENTEE_PERMISSIONS'))
    expect(collabBlock).toContain('social_listening: false')
  })

  it('mentee has social_listening: false', () => {
    const perms = readFileSync(resolve(ROOT, 'lib/permissions.ts'), 'utf-8')
    const menteeBlock = perms.slice(perms.indexOf('MENTEE_PERMISSIONS'), perms.indexOf('DEFAULT_PERMISSIONS'))
    expect(menteeBlock).toContain('social_listening: false')
  })

  it('owner has social_listening: true', () => {
    const perms = readFileSync(resolve(ROOT, 'lib/permissions.ts'), 'utf-8')
    const ownerBlock = perms.slice(perms.indexOf('OWNER_PERMISSIONS'), perms.indexOf('MANAGER_PERMISSIONS'))
    expect(ownerBlock).toContain('social_listening: true')
  })
})
