// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/validate.ts
// Z-612 equivalent — structural validation of the Social Listening block.
// ═══════════════════════════════════════════════════════════════════════

import * as fs from 'fs'
import { getSupportedPlatforms, getProvider, getProviderMaturity } from './providers/registry'
import './providers/init'
import { SOCIAL_SUBDOMAINS, SOCIAL_CAPABILITY_MATRIX } from './capabilities'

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

export function __VALIDATE_SOCIAL_BLOCK__(): ValidationResult {
  const checks: ValidationCheck[] = []

  // ── V01: Core source files exist ──
  const coreFiles = [
    'lib/social-listening/db.ts',
    'lib/social-listening/types.ts',
    'lib/social-listening/errors.ts',
    'lib/social-listening/observability.ts',
    'lib/social-listening/sentiment.ts',
    'lib/social-listening/watchlists.ts',
    'lib/social-listening/watchlist-items.ts',
    'lib/social-listening/mentions.ts',
    'lib/social-listening/alerts.ts',
    'lib/social-listening/alert-evaluator.ts',
    'lib/social-listening/incident-policy.ts',
    'lib/social-listening/calibration.ts',
    'lib/social-listening/dedup.ts',
    'lib/social-listening/comments.ts',
    'lib/social-listening/rate-limit.ts',
    'lib/social-listening/scheduler.ts',
    'lib/social-listening/connector-validation.ts',
    'lib/social-listening/scan-observability.ts',
    'lib/social-listening/capabilities.ts',
    'lib/social-listening/validate.ts',
    'lib/social-listening/health-model.ts',
    'lib/social-listening/operational-alerts.ts',
    'lib/social-listening/alert-evaluator.ts',
    'lib/social-listening/incident-policy.ts',
    'lib/social-listening/calibration.ts',
    'lib/social-listening/ingestion/engine.ts',
    'lib/social-listening/capture/pipeline.ts',
    'lib/social-listening/capture/normalizers.ts',
    'lib/social-listening/capture/types.ts',
    'lib/social-listening/providers/registry.ts',
    'lib/social-listening/providers/init.ts',
    'lib/social-listening/providers/instagram.ts',
    'lib/social-listening/providers/tiktok.ts',
    'lib/social-listening/providers/fetch.ts',
    'lib/social-listening/contracts/enums.ts',
    'lib/social-listening/contracts/entities.ts',
    'lib/social-listening/contracts/dto.ts',
    'lib/social-listening/contracts/schemas.ts',
    'lib/social-listening/contracts/index.ts',
  ]
  for (const f of coreFiles) {
    checks.push({ id: `V01_${f.split('/').pop()?.toUpperCase()}`, description: `Source: ${f}`, passed: fileExists(f) })
  }

  // ── V02: Route files exist ──
  const routes = [
    'app/api/social/watchlists/route.ts',
    'app/api/social/watchlists/[id]/route.ts',
    'app/api/social/watchlists/[id]/keywords/route.ts',
    'app/api/social/watchlists/[id]/creators/route.ts',
    'app/api/social/mentions/route.ts',
    'app/api/social/mentions/stats/route.ts',
    'app/api/social/alerts/route.ts',
    'app/api/social/alerts/rules/route.ts',
    'app/api/social/scan/route.ts',
    'app/api/social/comments/ingest/route.ts',
    'app/api/social/health/route.ts',
    'app/api/cron/social-sync/route.ts',
  ]
  for (const r of routes) {
    checks.push({ id: `V02_ROUTE_${r.split('/').slice(-2, -1)[0]?.toUpperCase()}`, description: `Route: ${r}`, passed: fileExists(r) })
  }

  // ── V03: UI pages exist ──
  const pages = [
    'app/(student)/social/watchlists/page.tsx',
    'app/(student)/social/mentions/page.tsx',
    'app/(student)/social/alerts/page.tsx',
  ]
  for (const p of pages) {
    checks.push({ id: `V03_PAGE_${p.split('/').slice(-2, -1)[0]?.toUpperCase()}`, description: `Page: ${p}`, passed: fileExists(p) })
  }

  // ── V04: Provider registry completeness ──
  const platforms = getSupportedPlatforms()
  checks.push({ id: 'V04_PROVIDERS_COUNT', description: `At least 2 providers registered`, passed: platforms.length >= 2, details: `Found: ${platforms.join(', ')}` })

  for (const p of platforms) {
    const adapter = getProvider(p)
    const maturity = getProviderMaturity(p)
    checks.push({
      id: `V04_PROVIDER_${p.toUpperCase()}`,
      description: `Provider ${p} is operational (not stub)`,
      passed: maturity !== 'stub' && !!adapter?.fetchPosts,
      details: `maturity=${maturity}`,
    })
  }

  // ── V05: Capability matrix completeness ──
  const matrixPlatforms = Object.keys(SOCIAL_CAPABILITY_MATRIX)
  const totalCells = matrixPlatforms.length * SOCIAL_SUBDOMAINS.length
  checks.push({
    id: 'V05_MATRIX_SIZE',
    description: `Capability matrix ${matrixPlatforms.length} × ${SOCIAL_SUBDOMAINS.length} = ${totalCells} cells`,
    passed: totalCells >= 16, // 2 platforms × 8 subdomains
    details: `${matrixPlatforms.join(', ')} × ${SOCIAL_SUBDOMAINS.length} subdomains`,
  })

  // ── V06: No inline BroadClient duplications ──
  const noInlineBroadClient = [
    'lib/social-listening/ingestion/engine.ts',
    'lib/social-listening/dedup.ts',
    'lib/social-listening/comments.ts',
    'lib/social-listening/scheduler.ts',
    'lib/social-listening/connector-validation.ts',
    'lib/social-listening/providers/fetch.ts',
  ]
  for (const f of noInlineBroadClient) {
    const content = fileExists(f) ? fs.readFileSync(f, 'utf-8') : ''
    const hasDup = content.includes('type BroadClient') || content.includes('function db(): BroadClient')
    checks.push({ id: `V06_NO_BROADCLIENT_${f.split('/').pop()?.toUpperCase()}`, description: `No inline BroadClient in ${f.split('/').pop()}`, passed: !hasDup })
  }

  // ── V07: Documents exist ──
  checks.push({ id: 'V07_CONTRACT', description: 'docs/SOCIAL-LISTENING-CONTRACT.md exists', passed: fileExists('docs/SOCIAL-LISTENING-CONTRACT.md') })

  // ── V08: Migrations exist ──
  const migrations = [
    'supabase/migrations/20260320000000_migration_v39_social_listening_full.sql',
    'supabase/migrations/20260320000001_migration_v40_social_ingest_events.sql',
  ]
  for (const m of migrations) {
    checks.push({ id: `V08_MIGRATION_${m.includes('v39') ? 'V39' : 'V40'}`, description: `Migration: ${m.split('/').pop()}`, passed: fileExists(m) })
  }

  // ── V09: No donor artifacts ──
  const socialDir = 'lib/social-listening'
  const allSocialFiles = fileExists(socialDir) ? getAllFiles(socialDir) : []
  const donorPatterns = ['NestFactory', '@nestjs', 'PrismaService', 'app.module', 'NextAuth']
  let donorFound = false
  for (const f of allSocialFiles) {
    if (!f.endsWith('.ts') && !f.endsWith('.tsx')) continue
    const content = fs.readFileSync(f, 'utf-8')
    for (const pat of donorPatterns) {
      if (content.includes(pat)) { donorFound = true; break }
    }
  }
  checks.push({ id: 'V09_NO_DONOR', description: 'No donor auth/nest/multi-org artifacts', passed: !donorFound })

  // ── Summary ──
  const passed = checks.filter(c => c.passed).length
  const failed = checks.filter(c => !c.passed).length

  return {
    block: 'social-listening',
    passed: failed === 0,
    checks,
    summary: { total: checks.length, passed, failed },
  }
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
