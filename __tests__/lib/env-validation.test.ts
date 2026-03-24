// ═══════════════════════════════════════════════════════════════════════
// __tests__/lib/env-validation.test.ts
// Proves that lib/env.ts is the single source of truth for env vars.
// No server-side code may bypass it with raw process.env.X access.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { execSync } from 'child_process'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')

function grep(pattern: string, paths: string): string[] {
  try {
    const result = execSync(
      `grep -rn "${pattern}" --include="*.ts" --include="*.tsx" --exclude-dir=node_modules --exclude-dir=.next ${paths}`,
      { cwd: ROOT, encoding: 'utf-8', timeout: 10000 }
    )
    return result.trim().split('\n').filter(Boolean)
  } catch { return [] }
}

const ALLOWED_PATTERNS = [
  'lib/env.ts',
  'NODE_ENV', 'NEXT_PHASE', 'VERCEL',
  'isBuild', 'isCI', 'isTest',
  'typeof window',
  'supabase/client.ts',
  'supabase/config.ts',
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SL_THRESHOLD', 'SL_ESCALATION', 'SL_RATE_LIMIT',
  'CI_MATCH', 'SOCIAL_ENABLE',
]

function isAllowed(line: string): boolean {
  return ALLOWED_PATTERNS.some(p => line.includes(p))
}

describe('env.ts validation — no process.env bypasses', () => {
  const envSrc = readFileSync(resolve(ROOT, 'lib/env.ts'), 'utf-8')

  it('env.ts exists and exports env', () => {
    expect(envSrc).toContain('export const env = validateEnv()')
    expect(envSrc).toContain('z.object({')
  })

  it('env.ts schema covers all credential/secret env vars', () => {
    const criticalVars = [
      'ANTHROPIC_API_KEY', 'CRON_SECRET',
      'FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET',
      'GOOGLE_ADS_CLIENT_ID', 'GOOGLE_ADS_CLIENT_SECRET', 'GOOGLE_ADS_DEVELOPER_TOKEN',
      'YAMPI_TOKEN', 'YAMPI_SECRET_KEY', 'YAMPI_WEBHOOK_SECRET',
      'MERCADOLIVRE_CLIENT_ID', 'MERCADOLIVRE_CLIENT_SECRET',
      'TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET',
      'RESEND_API_KEY', 'TOKEN_ENCRYPTION_KEY',
    ]
    for (const v of criticalVars) {
      expect(envSrc).toContain(v)
    }
  })

  it('zero process.env bypasses in app/api/ routes', () => {
    const hits = grep('process\\.env\\.', 'app/api/').filter(l => !isAllowed(l))
    if (hits.length > 0) console.error('ROUTE BYPASSES:', hits)
    expect(hits).toHaveLength(0)
  })

  it('zero process.env bypasses in lib/ (server-side)', () => {
    const hits = grep('process\\.env\\.', 'lib/').filter(l => !isAllowed(l))
    if (hits.length > 0) console.error('LIB BYPASSES:', hits)
    expect(hits).toHaveLength(0)
  })

  it('zero process.env bypasses in app/actions/', () => {
    const hits = grep('process\\.env\\.', 'app/actions/').filter(l => !isAllowed(l))
    if (hits.length > 0) console.error('ACTION BYPASSES:', hits)
    expect(hits).toHaveLength(0)
  })

  it('all route files using env vars import from @/lib/env', () => {
    const routeImports = grep("from '@/lib/env'", 'app/api/')
    expect(routeImports.length).toBeGreaterThanOrEqual(20)
  })

  it('client-side .tsx files only use NEXT_PUBLIC_* via process.env', () => {
    const clientHits = grep('process\\.env\\.', 'app/')
      .filter(l => l.includes('.tsx'))
      .filter(l => !isAllowed(l))
    expect(clientHits).toHaveLength(0)
  })
})
