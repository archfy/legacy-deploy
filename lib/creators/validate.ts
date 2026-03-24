// ═══════════════════════════════════════════════════════════════════════
// lib/creators/validate.ts
// Structural validation of the Creator Intelligence block.
// Equivalent of Z-612 for creators.
// ═══════════════════════════════════════════════════════════════════════

import * as fs from 'fs'

type ValidationCheck = {
  id: string
  description: string
  passed: boolean
  details?: string
}

type ValidationResult = {
  block: string
  passed: boolean
  checks: ValidationCheck[]
  summary: { total: number; passed: number; failed: number }
}

function fileExists(p: string): boolean {
  try { return fs.statSync(p).isFile() } catch { return false }
}

function readSafe(p: string): string {
  try { return fs.readFileSync(p, 'utf-8') } catch { return '' }
}

function getAllFiles(dir: string): string[] {
  const results: string[] = []
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true })
    for (const e of entries) {
      const full = `${dir}/${e.name}`
      if (e.isDirectory()) results.push(...getAllFiles(full))
      else results.push(full)
    }
  } catch { /* ignore */ }
  return results
}

export function __VALIDATE_CREATOR_BLOCK__(): ValidationResult {
  const checks: ValidationCheck[] = []

  // ── V01: Core source files exist ──────────────────────────────────

  const coreFiles = [
    'lib/creators/db.ts',
    'lib/creators/errors.ts',
    'lib/creators/contracts.ts',
    'lib/creators/observability.ts',
    'lib/creators/profile.ts',
    'lib/creators/health.ts',
    'lib/creators/media-kit.ts',
    'lib/creators/campaign-brief.ts',
    'lib/creators/matching.ts',
    'lib/creators/sentiment-enrichment.ts',
    'lib/creators/capabilities.ts',
    'lib/creators/validate.ts',
  ]
  for (const f of coreFiles) {
    checks.push({
      id: `V01_${f.split('/').pop()?.replace('.ts', '').toUpperCase()}`,
      description: `Source: ${f}`,
      passed: fileExists(f),
    })
  }

  // ── V02: Route files exist ────────────────────────────────────────

  const routes = [
    'app/api/creators/route.ts',
    'app/api/creators/[id]/route.ts',
    'app/api/creators/[id]/health/route.ts',
    'app/api/creators/[id]/media-kit/route.ts',
    'app/api/creators/briefs/route.ts',
    'app/api/creators/matches/route.ts',
  ]
  for (const r of routes) {
    checks.push({
      id: `V02_ROUTE_${r.split('/').slice(-2, -1)[0]?.toUpperCase()}`,
      description: `Route: ${r}`,
      passed: fileExists(r),
    })
  }

  // ── V03: UI pages exist ───────────────────────────────────────────

  const pages = [
    'app/(student)/creators/page.tsx',
    'app/(student)/creators/[id]/page.tsx',
    'app/(student)/creators/super-creators/page.tsx',
  ]
  for (const p of pages) {
    checks.push({
      id: `V03_PAGE_${p.split('/').slice(-2, -1)[0]?.toUpperCase()}`,
      description: `Page: ${p}`,
      passed: fileExists(p),
    })
  }

  // ── V04: UI components exist ──────────────────────────────────────

  const components = [
    'components/creators/CreatorCard.tsx',
    'components/creators/CreatorHealthBadge.tsx',
    'components/creators/CreatorFilters.tsx',
    'components/creators/CreatorMediaKitPanel.tsx',
    'components/creators/CreatorMatchList.tsx',
    'components/creators/BriefForm.tsx',
  ]
  for (const c of components) {
    checks.push({
      id: `V04_COMP_${c.split('/').pop()?.replace('.tsx', '').toUpperCase()}`,
      description: `Component: ${c}`,
      passed: fileExists(c),
    })
  }

  // ── V05: All routes use checkPermission('creator_intelligence') ───

  for (const r of routes) {
    const content = readSafe(r)
    checks.push({
      id: `V05_PERM_${r.split('/').slice(-2, -1)[0]?.toUpperCase()}`,
      description: `Route ${r.split('/').pop()} uses checkPermission('creator_intelligence')`,
      passed: content.includes('checkPermission') && content.includes('creator_intelligence'),
    })
  }

  // ── V06: All routes use verifyWorkspaceAccess ─────────────────────

  for (const r of routes) {
    const content = readSafe(r)
    checks.push({
      id: `V06_AUTH_${r.split('/').slice(-2, -1)[0]?.toUpperCase()}`,
      description: `Route ${r.split('/').pop()} uses verifyWorkspaceAccess`,
      passed: content.includes('verifyWorkspaceAccess'),
    })
  }

  // ── V07: contracts.ts completeness ────────────────────────────────

  const contracts = readSafe('lib/creators/contracts.ts')
  const requiredInterfaces = [
    'CreatorProfile', 'CreatorPlatformProfile', 'CreatorHealthScore',
    'HealthSignals', 'CreatorMediaKit', 'CampaignBrief', 'CreatorMatch', 'MatchReason',
  ]
  for (const iface of requiredInterfaces) {
    checks.push({
      id: `V07_IFACE_${iface.toUpperCase()}`,
      description: `contracts.ts exports interface ${iface}`,
      passed: contracts.includes(`export interface ${iface}`),
    })
  }

  const requiredSchemas = [
    'createCreatorSchema', 'updateCreatorSchema', 'createBriefSchema',
    'updateBriefSchema', 'upsertMediaKitSchema', 'computeMatchSchema',
  ]
  for (const schema of requiredSchemas) {
    checks.push({
      id: `V07_SCHEMA_${schema.toUpperCase()}`,
      description: `contracts.ts exports ${schema}`,
      passed: contracts.includes(`export const ${schema}`),
    })
  }

  // ── V08: db.ts exists with no inline BroadClient duplication ──────

  const dbContent = readSafe('lib/creators/db.ts')
  checks.push({
    id: 'V08_DB_IMPORT',
    description: 'db.ts imports from supabase/admin',
    passed: dbContent.includes("from '@/lib/supabase/admin'"),
  })

  // ── V09: errors.ts has typed error catalog ────────────────────────

  const errContent = readSafe('lib/creators/errors.ts')
  const requiredErrors = ['CI_INPUT_001', 'CI_INPUT_002', 'CI_AUTH_001', 'CI_DATA_001', 'CI_DATA_002']
  for (const e of requiredErrors) {
    checks.push({
      id: `V09_ERR_${e}`,
      description: `errors.ts defines ${e}`,
      passed: errContent.includes(e),
    })
  }
  checks.push({
    id: 'V09_ERR_RESPONSE',
    description: 'errors.ts exports creatorErrorResponse',
    passed: errContent.includes('export function creatorErrorResponse'),
  })

  // ── V10: observability.ts has required events ─────────────────────

  const obsContent = readSafe('lib/creators/observability.ts')
  checks.push({
    id: 'V10_OBS_SERVICE',
    description: 'observability uses service creator-intelligence',
    passed: obsContent.includes("'creator-intelligence'"),
  })
  checks.push({
    id: 'V10_OBS_LOGFN',
    description: 'observability exports logCreator',
    passed: obsContent.includes('export function logCreator'),
  })

  // ── V11: Migration exists ─────────────────────────────────────────

  const migrationFile = 'supabase/migrations/20260321000001_migration_v42_creators_core.sql'
  checks.push({
    id: 'V11_MIGRATION',
    description: 'Migration v42 exists',
    passed: fileExists(migrationFile),
  })

  const migrationContent = readSafe(migrationFile)
  const requiredTables = [
    'creator_profiles', 'creator_platform_profiles', 'creator_health_scores',
    'creator_media_kits', 'campaign_briefs', 'creator_matches',
  ]
  for (const t of requiredTables) {
    checks.push({
      id: `V11_TABLE_${t.toUpperCase()}`,
      description: `Migration creates ${t}`,
      passed: migrationContent.includes(`CREATE TABLE IF NOT EXISTS ${t}`),
    })
  }

  checks.push({
    id: 'V11_RLS_ENABLE',
    description: 'Migration enables RLS on all 6 tables',
    passed: (migrationContent.match(/ENABLE ROW LEVEL SECURITY/g) || []).length >= 6,
  })

  checks.push({
    id: 'V11_RLS_SERVICE_ROLE',
    description: 'Migration has service_role policies on all 6 tables',
    passed: (migrationContent.match(/service_role_all/g) || []).length >= 6,
  })

  checks.push({
    id: 'V11_RLS_WS_MEMBER',
    description: 'Migration has ws_member_access policies',
    passed: (migrationContent.match(/ws_member_access/g) || []).length >= 6,
  })

  // ── V12: Document exists ──────────────────────────────────────────

  checks.push({
    id: 'V12_CONTRACT',
    description: 'docs/CREATORS-CONTRACT.md exists',
    passed: fileExists('docs/CREATORS-CONTRACT.md'),
  })

  // ── V13: No donor artifacts ───────────────────────────────────────

  const creatorsDir = 'lib/creators'
  const allCreatorFiles = getAllFiles(creatorsDir)
  const routeDir = 'app/api/creators'
  const allRouteFiles = getAllFiles(routeDir)
  const compDir = 'components/creators'
  const allCompFiles = getAllFiles(compDir)

  const allFiles = [...allCreatorFiles, ...allRouteFiles, ...allCompFiles]
    .filter(f => !f.endsWith('validate.ts')) // exclude self — contains patterns as detection strings
  const donorPatterns = ['NestFactory', '@nestjs', 'PrismaService', 'app.module', 'NextAuth', 'organization_id', 'org_id']
  let donorFound = false
  let donorDetail = ''
  for (const f of allFiles) {
    if (!f.endsWith('.ts') && !f.endsWith('.tsx')) continue
    const content = fs.readFileSync(f, 'utf-8')
    for (const pat of donorPatterns) {
      if (content.includes(pat)) {
        donorFound = true
        donorDetail += `${f}: contains '${pat}'; `
      }
    }
  }
  checks.push({
    id: 'V13_NO_DONOR',
    description: 'No donor auth/nest/multi-org/prisma artifacts',
    passed: !donorFound,
    details: donorFound ? donorDetail : undefined,
  })

  // ── V14: Domain boundary — creators ≠ influencers ─────────────────

  const contractDoc = readSafe('docs/CREATORS-CONTRACT.md')
  checks.push({
    id: 'V14_BOUNDARY',
    description: 'Contract declares creators ≠ influencers boundary',
    passed: contractDoc.includes('Creators') && contractDoc.includes('Influencers') && contractDoc.includes('Operacional'),
  })

  // ── V15: Permissions system includes creator_intelligence ─────────

  const permsContent = readSafe('lib/permissions.ts')
  checks.push({
    id: 'V15_PERM_TYPE',
    description: 'PermissionsMap includes creator_intelligence',
    passed: permsContent.includes('creator_intelligence'),
  })

  // ── Summary ───────────────────────────────────────────────────────

  const passed = checks.filter(c => c.passed).length
  const failed = checks.filter(c => !c.passed).length

  return {
    block: 'creator-intelligence',
    passed: failed === 0,
    checks,
    summary: { total: checks.length, passed, failed },
  }
}
