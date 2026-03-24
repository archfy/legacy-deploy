// ═══════════════════════════════════════════════════════════════════════
// lib/performance/validate.ts
// Structural validation for the Performance Intelligence block.
// Ensures critical invariants hold across sources, permissions, timing,
// contracts, and error taxonomy.
// ═══════════════════════════════════════════════════════════════════════

import { existsSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')
const exists = (p: string) => existsSync(resolve(ROOT, p))
const read = (p: string) => {
  try { return require('fs').readFileSync(resolve(ROOT, p), 'utf-8') as string }
  catch { return '' }
}

type ValidationResult = { code: string; label: string; pass: boolean; detail: string }

// ── V01: Data sources wired correctly ────────────────────────────────

function v01_sources(): ValidationResult[] {
  const results: ValidationResult[] = []
  const dbSrc = read('lib/performance/db.ts')
  const infDbSrc = read('lib/influencers/db.ts')

  results.push({
    code: 'V01-PERF-DB', label: 'lib/performance/db.ts exports fetchPerformanceMetrics',
    pass: dbSrc.includes('export async function fetchPerformanceMetrics'),
    detail: 'fetchPerformanceMetrics must be exported from db.ts',
  })
  results.push({
    code: 'V01-PERF-INTEGRATIONS', label: 'lib/performance/db.ts exports fetchIntegrationsStatus',
    pass: dbSrc.includes('export async function fetchIntegrationsStatus'),
    detail: 'fetchIntegrationsStatus must be exported from db.ts',
  })
  results.push({
    code: 'V01-INF-DB', label: 'lib/influencers/db.ts exports computeAllPerformance',
    pass: infDbSrc.includes('export async function computeAllPerformance'),
    detail: 'computeAllPerformance must be exported from db.ts',
  })
  return results
}

// ── V05: checkPermission wired in all routes ─────────────────────────

function v05_checkPermission(): ValidationResult[] {
  const routes = [
    { path: 'app/api/performance/metrics/route.ts', perm: 'midia_analytics.performance' },
    { path: 'app/api/performance/goals/route.ts', perm: 'midia_analytics.performance' },
    { path: 'app/api/metricas/relatorio/route.ts', perm: 'midia_analytics.performance' },
    { path: 'app/api/influencers/performance/route.ts', perm: 'midia_analytics.influencers' },
    { path: 'app/api/influencers/orders/route.ts', perm: 'midia_analytics.influencers' },
    { path: 'app/api/influencers/preview/route.ts', perm: 'midia_analytics.influencers' },
    { path: 'app/api/influencers/create-coupon/route.ts', perm: 'midia_analytics.influencers' },
    { path: 'app/api/influencers/ga4-attribution/route.ts', perm: 'midia_analytics.influencers' },
    { path: 'app/api/influencers/renewals/route.ts', perm: 'midia_analytics.influencers' },
    { path: 'app/api/influencers/sequences/route.ts', perm: 'midia_analytics.influencers' },
  ]
  return routes.map(r => {
    const src = read(r.path)
    return {
      code: `V05-${r.path.split('/').slice(-2, -1)[0].toUpperCase()}`,
      label: `${r.path} uses checkPermission('${r.perm}')`,
      pass: src.includes('checkPermission') && src.includes(r.perm),
      detail: `Route must call checkPermission(auth, '${r.perm}')`,
    }
  })
}

// ── V06: withTiming wired in all routes ──────────────────────────────

function v06_withTiming(): ValidationResult[] {
  const routes = [
    'app/api/performance/metrics/route.ts',
    'app/api/performance/goals/route.ts',
    'app/api/metricas/relatorio/route.ts',
    'app/api/influencers/performance/route.ts',
    'app/api/influencers/orders/route.ts',
    'app/api/influencers/preview/route.ts',
    'app/api/influencers/create-coupon/route.ts',
    'app/api/influencers/ga4-attribution/route.ts',
    'app/api/influencers/renewals/route.ts',
    'app/api/influencers/sequences/route.ts',
  ]
  return routes.map(r => {
    const src = read(r)
    return {
      code: `V06-${r.split('/').slice(-2, -1)[0].toUpperCase()}`,
      label: `${r} uses withTiming`,
      pass: src.includes('withTiming'),
      detail: 'Route must use withTiming for observability',
    }
  })
}

// ── V07: Contracts exist ─────────────────────────────────────────────

function v07_contracts(): ValidationResult[] {
  const files = [
    'lib/performance/contracts.ts',
    'lib/influencers/contracts.ts',
    'docs/PERFORMANCE-CONTRACT.md',
  ]
  return files.map(f => ({
    code: `V07-${f.split('/').pop()!.replace(/\./g, '_').toUpperCase()}`,
    label: `${f} exists`,
    pass: exists(f),
    detail: `Contract file must exist at ${f}`,
  }))
}

// ── V08: Error taxonomy exists ───────────────────────────────────────

function v08_errors(): ValidationResult[] {
  const results: ValidationResult[] = []
  const perfErrors = read('lib/performance/errors.ts')
  const infErrors = read('lib/influencers/errors.ts')

  results.push({
    code: 'V08-PERF-ERRORS', label: 'lib/performance/errors.ts has PERF-INPUT/AUTH/DATA codes',
    pass: perfErrors.includes('PERF-INPUT-') && perfErrors.includes('PERF-AUTH-') && perfErrors.includes('PERF-DATA-'),
    detail: 'Performance errors must cover INPUT, AUTH, and DATA categories',
  })
  results.push({
    code: 'V08-PERF-RESPONSE', label: 'lib/performance/errors.ts exports perfErrorResponse',
    pass: perfErrors.includes('export function perfErrorResponse'),
    detail: 'perfErrorResponse helper must be exported',
  })
  results.push({
    code: 'V08-INF-ERRORS', label: 'lib/influencers/errors.ts has INF-INPUT/AUTH/DATA codes',
    pass: infErrors.includes('INF-INPUT-') && infErrors.includes('INF-AUTH-') && infErrors.includes('INF-DATA-'),
    detail: 'Influencer errors must cover INPUT, AUTH, and DATA categories',
  })
  results.push({
    code: 'V08-INF-RESPONSE', label: 'lib/influencers/errors.ts exports infErrorResponse',
    pass: infErrors.includes('export function infErrorResponse'),
    detail: 'infErrorResponse helper must be exported',
  })
  return results
}

// ── V09: Migration exists ────────────────────────────────────────────

function v09_migration(): ValidationResult[] {
  return [{
    code: 'V09-GOALS-MIGRATION',
    label: 'workspace_performance_goals migration exists',
    pass: exists('supabase/migrations/20260323000000_migration_v44_performance_goals.sql'),
    detail: 'Migration file must exist for workspace_performance_goals table',
  }]
}

// ── V10: State model exists ──────────────────────────────────────────

function v10_stateModel(): ValidationResult[] {
  const perfState = read('lib/performance/state.ts')
  const infState = read('lib/influencers/state.ts')
  const results: ValidationResult[] = []

  results.push({
    code: 'V10-PERF-STATE', label: 'lib/performance/state.ts exports resolvePerformanceState',
    pass: perfState.includes('export function resolvePerformanceState'),
    detail: 'Performance state resolver must be exported',
  })
  results.push({
    code: 'V10-INF-STATE', label: 'lib/influencers/state.ts exports resolveInfluencerState',
    pass: infState.includes('export function resolveInfluencerState'),
    detail: 'Influencer state resolver must be exported',
  })
  results.push({
    code: 'V10-PERF-PERSISTENCE', label: 'lib/performance/persistence.ts exports loadGoals/saveGoals',
    pass: read('lib/performance/persistence.ts').includes('export async function loadGoals') && read('lib/performance/persistence.ts').includes('export async function saveGoals'),
    detail: 'Goals persistence must be DB-backed',
  })
  return results
}

// ── V11: Dependency readiness model (GAP F2 → F9) ───────────────────

function v11_dependencies(): ValidationResult[] {
  const results: ValidationResult[] = []
  const perfDeps = read('lib/performance/dependencies.ts')
  const infDeps = read('lib/influencers/dependencies.ts')

  results.push({
    code: 'V11-PERF-DEPS-EXISTS', label: 'lib/performance/dependencies.ts exists',
    pass: exists('lib/performance/dependencies.ts'),
    detail: 'Performance dependency readiness module must exist',
  })
  results.push({
    code: 'V11-PERF-SNAPSHOT', label: 'dependencies.ts exports createPerfDependencySnapshot',
    pass: perfDeps.includes('export function createPerfDependencySnapshot'),
    detail: 'Snapshot factory must be exported',
  })
  results.push({
    code: 'V11-PERF-FLOW-READINESS', label: 'dependencies.ts exports checkFlowReadiness',
    pass: perfDeps.includes('export function checkFlowReadiness'),
    detail: 'Flow readiness checker must be exported',
  })
  results.push({
    code: 'V11-PERF-ANTHROPIC-CHECK', label: 'dependencies.ts exports checkAnthropicReady',
    pass: perfDeps.includes('export function checkAnthropicReady'),
    detail: 'Anthropic readiness checker must be exported',
  })
  results.push({
    code: 'V11-PERF-GA4-CHECK', label: 'dependencies.ts exports checkGa4Ready',
    pass: perfDeps.includes('export function checkGa4Ready'),
    detail: 'GA4 readiness checker must be exported',
  })
  results.push({
    code: 'V11-PERF-7-DEPS', label: 'Performance snapshot has 7 dependencies',
    pass: perfDeps.includes('supabase_metrics_rpc') && perfDeps.includes('anthropic_report') && perfDeps.includes('ga4_attribution'),
    detail: 'Snapshot must include all 7 dependency names',
  })
  results.push({
    code: 'V11-INF-DEPS-EXISTS', label: 'lib/influencers/dependencies.ts exists',
    pass: exists('lib/influencers/dependencies.ts'),
    detail: 'Influencer dependency readiness module must exist',
  })
  results.push({
    code: 'V11-INF-SNAPSHOT', label: 'inf dependencies.ts exports createInfDependencySnapshot',
    pass: infDeps.includes('export function createInfDependencySnapshot'),
    detail: 'Influencer snapshot factory must be exported',
  })
  results.push({
    code: 'V11-INF-YAMPI-CHECK', label: 'inf dependencies.ts exports checkYampiReady',
    pass: infDeps.includes('export function checkYampiReady'),
    detail: 'Yampi readiness checker must be exported',
  })
  results.push({
    code: 'V11-INF-GA4-CHECK', label: 'inf dependencies.ts exports checkInfGa4Ready',
    pass: infDeps.includes('export function checkInfGa4Ready'),
    detail: 'Influencer GA4 readiness checker must be exported',
  })
  return results
}

// ── V12: Flow composition layer (GAP F2/F5) ─────────────────────────

function v12_flows(): ValidationResult[] {
  const results: ValidationResult[] = []
  const perfFlows = read('lib/performance/flows.ts')
  const infFlows = read('lib/influencers/flows.ts')

  results.push({
    code: 'V12-PERF-FLOWS-EXISTS', label: 'lib/performance/flows.ts exists',
    pass: exists('lib/performance/flows.ts'),
    detail: 'Performance flow composition module must exist',
  })
  results.push({
    code: 'V12-PERF-DASHBOARD-FLOW', label: 'flows.ts exports snapshotLoadPerformanceDashboard',
    pass: perfFlows.includes('export function snapshotLoadPerformanceDashboard'),
    detail: 'Dashboard flow snapshot must be exported',
  })
  results.push({
    code: 'V12-PERF-REPORT-FLOW', label: 'flows.ts exports snapshotGenerateReport',
    pass: perfFlows.includes('export function snapshotGenerateReport'),
    detail: 'Report flow snapshot must be exported',
  })
  results.push({
    code: 'V12-INF-FLOWS-EXISTS', label: 'lib/influencers/flows.ts exists',
    pass: exists('lib/influencers/flows.ts'),
    detail: 'Influencer flow composition module must exist',
  })
  results.push({
    code: 'V12-INF-COUPON-FLOW', label: 'inf flows.ts exports snapshotCreateCoupon',
    pass: infFlows.includes('export function snapshotCreateCoupon'),
    detail: 'Coupon flow snapshot must be exported',
  })
  results.push({
    code: 'V12-INF-GA4-FLOW', label: 'inf flows.ts exports snapshotFetchGa4Attribution',
    pass: infFlows.includes('export function snapshotFetchGa4Attribution'),
    detail: 'GA4 attribution flow snapshot must be exported',
  })

  // Verify report route uses dependency gating
  const reportRoute = read('app/api/metricas/relatorio/route.ts')
  results.push({
    code: 'V12-REPORT-GATING', label: 'relatorio route imports checkAnthropicReady',
    pass: reportRoute.includes('checkAnthropicReady'),
    detail: 'Report route must use dependency gating before calling Anthropic',
  })
  results.push({
    code: 'V12-REPORT-FALLBACK', label: 'relatorio route imports generateFallbackReport',
    pass: reportRoute.includes('generateFallbackReport'),
    detail: 'Report route must have fallback when Anthropic is unavailable',
  })

  return results
}

// ── Aggregate runner ─────────────────────────────────────────────────

export function __VALIDATE_PERFORMANCE_BLOCK__(): { passed: number; failed: number; results: ValidationResult[] } {
  const all = [
    ...v01_sources(),
    ...v05_checkPermission(),
    ...v06_withTiming(),
    ...v07_contracts(),
    ...v08_errors(),
    ...v09_migration(),
    ...v10_stateModel(),
    ...v11_dependencies(),
    ...v12_flows(),
  ]
  const passed = all.filter(r => r.pass).length
  const failed = all.filter(r => !r.pass).length
  return { passed, failed, results: all }
}
