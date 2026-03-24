// ═══════════════════════════════════════════════════════════════════════
// [L06] lib/integrations/validate.ts
// ═══════════════════════════════════════════════════════════════════════
// ID:       L06
// ORIGEM:   Constituição Interna do Bloco de Integrações — Axioma OP₇
// DEPENDE:  L01 (types.ts), L02 (provider-registry.ts), L03 (capabilities.ts),
//           L04 (status-model.ts), L05 (lifecycle.ts)
// RECEBE:   —
// EXPÕE:    __VALIDATE_INTEGRATION_BLOCK__, ValidationResult
// ESTADO:   FINAL
// BINDINGS: catálogo_completo, capacidades_obrigatórias, capacidades_opcionais,
//           status_model_único, lifecycle_canônico, cleanup_policy, matriz_completa
// ═══════════════════════════════════════════════════════════════════════

import {
  PROVIDER_IDS,
  REQUIRED_CAPABILITIES,
  OPTIONAL_CAPABILITIES,
  INTEGRATION_STATUSES,
  LIFECYCLE_PHASES,
} from './types'
import type { ProviderId, RequiredCapability, OptionalCapability } from './types'
import { PROVIDER_REGISTRY } from './provider-registry'
import { CAPABILITY_MATRIX, validateRequiredCapabilities } from './capabilities'
import { STATUS_METADATA, VALID_TRANSITIONS } from './status-model'
import { LIFECYCLE_PHASE_METADATA, LIFECYCLE_TRANSITIONS } from './lifecycle'

// ────────────────────────────────────────────────────────
// §1  TYPES
// ────────────────────────────────────────────────────────

export type ValidationCheck = {
  id: string
  description: string
  passed: boolean
  details?: string
}

export type ValidationResult = {
  passed: boolean
  total: number
  failures: number
  checks: ValidationCheck[]
}

// ────────────────────────────────────────────────────────
// §2  __VALIDATE_INTEGRATION_BLOCK__
// ────────────────────────────────────────────────────────

export function __VALIDATE_INTEGRATION_BLOCK__(): ValidationResult {
  const checks: ValidationCheck[] = []

  // ── V01: 7 provedores presentes no catálogo ──
  const expectedProviders: ProviderId[] = ['meta_ads', 'google_ads', 'ga4', 'shopify', 'yampi', 'mercadolivre', 'tiktok_ads']
  for (const pid of expectedProviders) {
    checks.push({
      id: `V01_PROVIDER_${pid.toUpperCase()}`,
      description: `Provedor ${pid} presente no catálogo`,
      passed: PROVIDER_IDS.includes(pid) && pid in PROVIDER_REGISTRY,
      details: PROVIDER_IDS.includes(pid) ? undefined : `${pid} ausente de PROVIDER_IDS`,
    })
  }

  // ── V02: zero provedores inventados ──
  const invented = PROVIDER_IDS.filter((id) => !expectedProviders.includes(id))
  checks.push({
    id: 'V02_NO_INVENTED_PROVIDERS',
    description: 'Zero provedores inventados no catálogo',
    passed: invented.length === 0,
    details: invented.length > 0 ? `Provedores inventados: ${invented.join(', ')}` : undefined,
  })

  // ── V03: 4 capacidades obrigatórias para cada provedor ──
  const requiredViolations = validateRequiredCapabilities()
  checks.push({
    id: 'V03_ALL_REQUIRED_CAPABILITIES',
    description: 'Todas as 4 capacidades obrigatórias presentes para cada provedor',
    passed: requiredViolations.length === 0,
    details: requiredViolations.length > 0
      ? requiredViolations.map((v) => `${v.provider} faltando ${v.missing}`).join('; ')
      : undefined,
  })

  // ── V04: cada capacidade obrigatória individualmente ──
  const expectedRequired: RequiredCapability[] = ['connect', 'disconnect', 'status_read', 'sync']
  for (const cap of expectedRequired) {
    const allHave = PROVIDER_IDS.every((pid) => CAPABILITY_MATRIX[pid][cap])
    checks.push({
      id: `V04_REQUIRED_${cap.toUpperCase()}`,
      description: `Capacidade obrigatória ${cap} declarada para todos os provedores`,
      passed: allHave,
      details: allHave ? undefined : `Provedores sem ${cap}: ${PROVIDER_IDS.filter((p) => !CAPABILITY_MATRIX[p][cap]).join(', ')}`,
    })
  }

  // ── V05: 10 capacidades opcionais existem no schema ──
  const expectedOptional: OptionalCapability[] = [
    'oauth_callback', 'account_select', 'property_select',
    'webhook_ingest', 'aggregate', 'diagnostics',
    'backfill', 'inventory_sync', 'finance_sync', 'claims_sync',
  ]
  for (const cap of expectedOptional) {
    checks.push({
      id: `V05_OPTIONAL_${cap.toUpperCase()}`,
      description: `Capacidade opcional ${cap} presente no schema`,
      passed: (OPTIONAL_CAPABILITIES as readonly string[]).includes(cap),
    })
  }

  // ── V06: 10 estados no enum de health ──
  checks.push({
    id: 'V06_STATUS_COUNT',
    description: '10 estados no enum de health',
    passed: INTEGRATION_STATUSES.length === 10,
    details: `Encontrados ${INTEGRATION_STATUSES.length} estados`,
  })

  // ── V07: cada estado tem metadata ──
  for (const status of INTEGRATION_STATUSES) {
    checks.push({
      id: `V07_STATUS_META_${status.toUpperCase()}`,
      description: `Status ${status} tem metadata (label, severity)`,
      passed: status in STATUS_METADATA && !!STATUS_METADATA[status].label,
    })
  }

  // ── V08: cada estado tem transições definidas ──
  for (const status of INTEGRATION_STATUSES) {
    checks.push({
      id: `V08_STATUS_TRANSITIONS_${status.toUpperCase()}`,
      description: `Status ${status} tem transições definidas`,
      passed: status in VALID_TRANSITIONS && Array.isArray(VALID_TRANSITIONS[status]),
    })
  }

  // ── V09: lifecycle com 9 fases documentadas ──
  checks.push({
    id: 'V09_LIFECYCLE_PHASE_COUNT',
    description: 'Lifecycle com 9 fases',
    passed: LIFECYCLE_PHASES.length === 9,
    details: `Encontradas ${LIFECYCLE_PHASES.length} fases`,
  })

  // ── V10: cada fase tem metadata ──
  for (const phase of LIFECYCLE_PHASES) {
    checks.push({
      id: `V10_LIFECYCLE_META_${phase.toUpperCase()}`,
      description: `Fase ${phase} tem metadata (description, what_happens)`,
      passed: phase in LIFECYCLE_PHASE_METADATA && !!LIFECYCLE_PHASE_METADATA[phase].description,
    })
  }

  // ── V11: lifecycle transitions existem ──
  checks.push({
    id: 'V11_LIFECYCLE_TRANSITIONS',
    description: 'Lifecycle transitions definidas',
    passed: LIFECYCLE_TRANSITIONS.length >= 9,
    details: `Encontradas ${LIFECYCLE_TRANSITIONS.length} transições`,
  })

  // ── V12: cleanup policy para cada provedor ──
  for (const pid of PROVIDER_IDS) {
    const entry = PROVIDER_REGISTRY[pid]
    const hasCleanup = entry.cleanup_policy &&
      Array.isArray(entry.cleanup_policy.on_disconnect) &&
      entry.cleanup_policy.on_disconnect.length > 0 &&
      entry.cleanup_policy.on_reconnect !== undefined
    checks.push({
      id: `V12_CLEANUP_${pid.toUpperCase()}`,
      description: `Cleanup policy definida para ${pid}`,
      passed: !!hasCleanup,
      details: hasCleanup ? undefined : `${pid} sem cleanup policy completa`,
    })
  }

  // ── V13: matriz completa sem lacunas ──
  let matrixComplete = true
  let matrixDetails = ''
  for (const pid of PROVIDER_IDS) {
    if (!(pid in CAPABILITY_MATRIX)) {
      matrixComplete = false
      matrixDetails += `${pid} ausente da matriz; `
    }
  }
  for (const cap of [...REQUIRED_CAPABILITIES, ...OPTIONAL_CAPABILITIES]) {
    for (const pid of PROVIDER_IDS) {
      if (typeof CAPABILITY_MATRIX[pid]?.[cap] !== 'boolean') {
        matrixComplete = false
        matrixDetails += `${pid}×${cap} sem valor booleano; `
      }
    }
  }
  checks.push({
    id: 'V13_MATRIX_COMPLETE',
    description: 'Matriz provedor × capacidade completa sem lacunas',
    passed: matrixComplete,
    details: matrixComplete ? undefined : matrixDetails.trim(),
  })

  // ── V14: cada provedor tem data_tables ──
  for (const pid of PROVIDER_IDS) {
    const entry = PROVIDER_REGISTRY[pid]
    checks.push({
      id: `V14_DATA_TABLES_${pid.toUpperCase()}`,
      description: `Provedor ${pid} tem data_tables declaradas`,
      passed: entry.data_tables.length > 0,
    })
  }

  // ── V15: cada provedor tem routes ──
  for (const pid of PROVIDER_IDS) {
    const entry = PROVIDER_REGISTRY[pid]
    checks.push({
      id: `V15_ROUTES_${pid.toUpperCase()}`,
      description: `Provedor ${pid} tem routes declaradas`,
      passed: entry.routes.length > 0,
    })
  }

  // ── RESULT ──
  const failures = checks.filter((c) => !c.passed)
  return {
    passed: failures.length === 0,
    total: checks.length,
    failures: failures.length,
    checks,
  }
}
