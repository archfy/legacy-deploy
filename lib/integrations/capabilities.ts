// ═══════════════════════════════════════════════════════════════════════
// [L03] lib/integrations/capabilities.ts
// ═══════════════════════════════════════════════════════════════════════
// ID:       L03
// ORIGEM:   Constituição Interna do Bloco de Integrações — Axiomas INT₂, INT₅
// DEPENDE:  L01 (types.ts), L02 (provider-registry.ts)
// RECEBE:   —
// EXPÕE:    CAPABILITY_MATRIX, buildCapabilityMatrix,
//           getProviderCapabilities, hasCapability,
//           getProvidersWithCapability, getMissingRequiredCapabilities
// ESTADO:   FINAL
// BINDINGS: capacidades_obrigatórias ✅, capacidades_opcionais ✅, matriz_completa ✅
// ═══════════════════════════════════════════════════════════════════════

import type {
  ProviderId,
  Capability,
  RequiredCapability,
  OptionalCapability,
  CapabilityMatrix,
} from './types'
import {
  PROVIDER_IDS,
  REQUIRED_CAPABILITIES,
  OPTIONAL_CAPABILITIES,
  ALL_CAPABILITIES,
} from './types'
import { PROVIDER_REGISTRY } from './provider-registry'

// ────────────────────────────────────────────────────────
// §1  BUILD MATRIX — constrói a tabela cruzada provedor × capacidade
// ────────────────────────────────────────────────────────

export function buildCapabilityMatrix(): CapabilityMatrix {
  const matrix = {} as CapabilityMatrix
  for (const providerId of PROVIDER_IDS) {
    const entry = PROVIDER_REGISTRY[providerId]
    const row = {} as Record<Capability, boolean>
    for (const cap of ALL_CAPABILITIES) {
      row[cap] = (entry.capabilities as readonly string[]).includes(cap)
    }
    matrix[providerId] = row
  }
  return matrix
}

/**
 * Matriz pré-computada — verdade central de capacidades.
 *
 * Tabela cruzada (leitura visual):
 *
 * Provider       | connect | disconnect | status_read | sync | oauth_callback | account_select | property_select | webhook_ingest | aggregate | diagnostics | backfill | inventory_sync | finance_sync | claims_sync
 * -------------- | ------- | ---------- | ----------- | ---- | -------------- | -------------- | --------------- | -------------- | --------- | ----------- | -------- | -------------- | ------------ | -----------
 * meta_ads       |    ✅   |     ✅     |      ✅     |  ✅  |       ✅       |       ✅       |        ❌       |       ❌       |     ❌    |      ❌     |    ❌    |       ❌       |      ❌      |     ❌
 * google_ads     |    ✅   |     ✅     |      ✅     |  ✅  |       ✅       |       ✅       |        ❌       |       ❌       |     ❌    |      ❌     |    ❌    |       ❌       |      ❌      |     ❌
 * ga4            |    ✅   |     ✅     |      ✅     |  ✅  |       ✅       |       ❌       |        ✅       |       ❌       |     ❌    |      ❌     |    ❌    |       ❌       |      ❌      |     ❌
 * shopify        |    ✅   |     ✅     |      ✅     |  ✅  |       ❌       |       ❌       |        ❌       |       ❌       |     ❌    |      ❌     |    ❌    |       ❌       |      ❌      |     ❌
 * yampi          |    ✅   |     ✅     |      ✅     |  ✅  |       ❌       |       ❌       |        ❌       |       ✅       |     ✅    |      ✅     |    ❌    |       ❌       |      ❌      |     ❌
 * mercadolivre   |    ✅   |     ✅     |      ✅     |  ✅  |       ✅       |       ❌       |        ❌       |       ✅       |     ❌    |      ❌     |    ✅    |       ✅       |      ✅      |     ✅
 */
export const CAPABILITY_MATRIX: CapabilityMatrix = buildCapabilityMatrix()

// ────────────────────────────────────────────────────────
// §2  QUERY FUNCTIONS
// ────────────────────────────────────────────────────────

export function getProviderCapabilities(providerId: ProviderId): readonly Capability[] {
  return PROVIDER_REGISTRY[providerId].capabilities
}

export function hasCapability(providerId: ProviderId, capability: Capability): boolean {
  return CAPABILITY_MATRIX[providerId][capability]
}

export function getProvidersWithCapability(capability: Capability): ProviderId[] {
  return PROVIDER_IDS.filter((id) => CAPABILITY_MATRIX[id][capability])
}

/**
 * Retorna capacidades obrigatórias ausentes para um provedor.
 * Se retornar array vazio, o provedor é completo.
 */
export function getMissingRequiredCapabilities(providerId: ProviderId): RequiredCapability[] {
  return REQUIRED_CAPABILITIES.filter(
    (cap) => !CAPABILITY_MATRIX[providerId][cap],
  ) as RequiredCapability[]
}

/**
 * Retorna capacidades opcionais presentes para um provedor.
 */
export function getOptionalCapabilitiesFor(providerId: ProviderId): OptionalCapability[] {
  return OPTIONAL_CAPABILITIES.filter(
    (cap) => CAPABILITY_MATRIX[providerId][cap],
  ) as OptionalCapability[]
}

/**
 * Valida que todos os provedores possuem todas as capacidades obrigatórias.
 * Retorna lista de violações (vazia = OK).
 */
export function validateRequiredCapabilities(): Array<{ provider: ProviderId; missing: RequiredCapability }> {
  const violations: Array<{ provider: ProviderId; missing: RequiredCapability }> = []
  for (const providerId of PROVIDER_IDS) {
    for (const cap of REQUIRED_CAPABILITIES) {
      if (!CAPABILITY_MATRIX[providerId][cap]) {
        violations.push({ provider: providerId, missing: cap })
      }
    }
  }
  return violations
}
