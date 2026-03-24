// ═══════════════════════════════════════════════════════════════════════
// lib/pipeline/validate.ts — __VALIDATE_PIPELINE_BLOCK__
// Runtime validator for Pipeline / Kanban / Ads Monitorados block.
// ═══════════════════════════════════════════════════════════════════════

import * as fs from 'fs'

type Check = { id: string; description: string; passed: boolean }
type ValidationResult = { passed: boolean; checks: Check[]; summary: string }

function fileExists(p: string): boolean { try { return fs.statSync(p).isFile() } catch { return false } }
function fileContains(p: string, s: string): boolean { try { return fs.readFileSync(p, 'utf-8').includes(s) } catch { return false } }

export function __VALIDATE_PIPELINE_BLOCK__(): ValidationResult {
  const checks: Check[] = []

  // V01 — Core files
  const coreFiles = [
    'lib/pipeline/contracts.ts', 'lib/pipeline/db.ts', 'lib/pipeline/errors.ts',
    'lib/pipeline/observability.ts', 'lib/pipeline/board.ts', 'lib/pipeline/cards.ts',
    'lib/pipeline/stages.ts', 'lib/pipeline/card-types.ts', 'lib/pipeline/workflow.ts',
    'lib/pipeline/card-detail.ts', 'lib/pipeline/linking.ts', 'lib/pipeline/validate.ts',
    'lib/pipeline/admin.ts',
    'lib/ads-usage/flags.ts', 'lib/ads-usage/observability.ts',
  ]
  for (const f of coreFiles) {
    checks.push({ id: `V01_${f.split('/').pop()!.replace('.ts', '').toUpperCase()}`, description: `Core file: ${f}`, passed: fileExists(f) })
  }

  // V02 — Route files
  const routeFiles = [
    'app/api/pipeline/route.ts', 'app/api/pipeline/cards/route.ts',
    'app/api/pipeline/cards/[id]/route.ts', 'app/api/pipeline/cards/[id]/move/route.ts',
    'app/api/ads-monitorados/route.ts', 'app/api/ads-monitorados/[id]/route.ts',
    'app/api/ads-monitorados/link/route.ts',
  ]
  for (const f of routeFiles) {
    checks.push({ id: `V02_${f.split('/').slice(-2).join('_').replace(/[\[\]\.]/g, '').toUpperCase()}`, description: `Route: ${f}`, passed: fileExists(f) })
  }

  // V03 — Pages
  checks.push({ id: 'V03_PIPELINE_PAGE', description: 'Pipeline page', passed: fileExists('app/(student)/pipeline/page.tsx') })
  checks.push({ id: 'V03_ADS_PAGE', description: 'Ads monitorados page', passed: fileExists('app/(student)/ads-monitorados/page.tsx') })

  // V04 — Components
  const components = [
    'components/pipeline/PipelineBoard.tsx', 'components/pipeline/PipelineColumn.tsx',
    'components/pipeline/PipelineCard.tsx', 'components/pipeline/CardDetailDrawer.tsx',
    'components/ads/AdMonitorCard.tsx', 'components/ads/AdMonitorFilters.tsx', 'components/ads/AdMonitorDetail.tsx',
  ]
  for (const f of components) {
    checks.push({ id: `V04_${f.split('/').pop()!.replace('.tsx', '').toUpperCase()}`, description: `Component: ${f}`, passed: fileExists(f) })
  }

  // V05 — checkPermission('pipeline') in all routes
  for (const f of routeFiles) {
    checks.push({ id: `V05_PERM_${f.split('/').slice(-2).join('_').replace(/[\[\]\.]/g, '').toUpperCase()}`, description: `checkPermission('pipeline') in ${f}`, passed: fileContains(f, "checkPermission(auth, 'pipeline')") })
  }

  // V06 — withTiming in all routes
  for (const f of routeFiles) {
    checks.push({ id: `V06_TIMING_${f.split('/').slice(-2).join('_').replace(/[\[\]\.]/g, '').toUpperCase()}`, description: `withTiming in ${f}`, passed: fileContains(f, 'withTiming') })
  }

  // V07 — Contracts: interfaces and schemas
  const contractsFile = 'lib/pipeline/contracts.ts'
  const ifaces = ['PipelineBoard', 'PipelineCard', 'PipelineCardEvent', 'AdUsageFlag', 'CardDetail']
  for (const i of ifaces) {
    checks.push({ id: `V07_IFACE_${i.toUpperCase()}`, description: `Interface ${i}`, passed: fileContains(contractsFile, `export interface ${i}`) })
  }
  const schemas = ['createBoardSchema', 'createCardSchema', 'moveCardSchema', 'linkAdSchema', 'unlinkAdSchema']
  for (const s of schemas) {
    checks.push({ id: `V07_SCHEMA_${s.toUpperCase()}`, description: `Schema ${s}`, passed: fileContains(contractsFile, `export const ${s}`) })
  }

  // V08 — db.ts imports
  const dbFile = 'lib/pipeline/db.ts'
  const dbFns = ['fetchBoards', 'fetchCards', 'fetchCardById', 'createCard', 'updateCard', 'insertCardEvent', 'fetchAdFlags', 'insertAdFlag', 'deleteAdFlag', 'fetchCardsByEntity']
  for (const fn of dbFns) {
    checks.push({ id: `V08_DB_${fn.toUpperCase()}`, description: `db.ts exports ${fn}`, passed: fileContains(dbFile, `export async function ${fn}`) })
  }

  // V09 — Errors catalog
  const errFile = 'lib/pipeline/errors.ts'
  const errCodes = ['PL-INPUT-001', 'PL-INPUT-003', 'PL-INPUT-004', 'PL-AUTH-001', 'PL-DATA-001', 'PL-DATA-002']
  for (const c of errCodes) {
    checks.push({ id: `V09_ERR_${c.replace(/-/g, '_')}`, description: `Error ${c}`, passed: fileContains(errFile, c) })
  }

  // V10 — Migration
  const migFile = 'supabase/migrations/20260321000002_migration_v43_pipeline_ads_core.sql'
  checks.push({ id: 'V10_MIGRATION', description: 'Migration file exists', passed: fileExists(migFile) })
  const tables = ['pipeline_boards', 'pipeline_cards', 'pipeline_card_events', 'ad_usage_flags']
  for (const t of tables) {
    checks.push({ id: `V10_TABLE_${t.toUpperCase()}`, description: `Table ${t}`, passed: fileContains(migFile, `CREATE TABLE IF NOT EXISTS ${t}`) })
  }
  checks.push({ id: 'V10_RLS_ENABLE', description: 'RLS enabled on all 4 tables', passed: tables.every(t => fileContains(migFile, `ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY`)) })
  checks.push({ id: 'V10_RLS_SERVICE_ROLE', description: 'service_role policies', passed: tables.every(t => fileContains(migFile, `"service_role_all" ON ${t}`)) })
  checks.push({ id: 'V10_RLS_WS_MEMBER', description: 'ws_member_access policies', passed: tables.every(t => fileContains(migFile, `"ws_member_access" ON ${t}`)) })

  // V11 — Feature key in permissions.ts
  checks.push({ id: 'V11_FEATURE_KEY', description: "permissions.ts has 'pipeline' key", passed: fileContains('lib/permissions.ts', 'pipeline: boolean') })
  checks.push({ id: 'V11_ROUTE_MAP', description: "ROUTE_PERMISSION_MAP has /pipeline", passed: fileContains('lib/permissions.ts', "'/pipeline': 'pipeline'") })

  // V12 — Document
  checks.push({ id: 'V12_CONTRACT', description: 'PIPELINE-CONTRACT.md', passed: fileExists('docs/PIPELINE-CONTRACT.md') })

  // V13 — No donor artifacts (exclude validate.ts itself which contains pattern strings)
  const scanFiles = [...coreFiles, ...routeFiles].filter(f => !f.endsWith('validate.ts'))
  const donorPatterns = ['@nestjs', 'NestFactory', 'from "next-auth"', 'selectOrg', 'AdminGuard']
  let donorClean = true
  for (const f of scanFiles) {
    for (const p of donorPatterns) {
      if (fileContains(f, p)) { donorClean = false; break }
    }
  }
  checks.push({ id: 'V13_NO_DONOR', description: 'No donor artifacts', passed: donorClean })

  // V14 — N+1 fix: db.ts has fetchCardsByEntity
  checks.push({ id: 'V14_N1_FIX', description: 'db.ts has fetchCardsByEntity (N+1 fix)', passed: fileContains(dbFile, 'fetchCardsByEntity') })

  // V15 — Linking enrichment
  checks.push({ id: 'V15_RESOLVE_CHAIN', description: 'linking.ts has resolveEntityChain', passed: fileContains('lib/pipeline/linking.ts', 'resolveEntityChain') })
  checks.push({ id: 'V15_ENRICH', description: 'linking.ts has enrichEntityData', passed: fileContains('lib/pipeline/linking.ts', 'enrichEntityData') })

  const passed = checks.every(c => c.passed)
  const failed = checks.filter(c => !c.passed)
  const summary = passed
    ? `✅ ALL ${checks.length} CHECKS PASSED`
    : `❌ ${failed.length}/${checks.length} FAILED: ${failed.map(c => c.id).join(', ')}`

  return { passed, checks, summary }
}
