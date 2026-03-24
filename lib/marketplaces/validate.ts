// ═══════════════════════════════════════════════════════════════════════
// lib/marketplaces/validate.ts
// ═══════════════════════════════════════════════════════════════════════
// Structural validation for the Block 2 constitution.
// Run at test time to prove the registry is complete and consistent.
// ═══════════════════════════════════════════════════════════════════════

import { MARKETPLACE_IDS, SUBDOMAINS } from './types'
import { MARKETPLACE_REGISTRY, MANUAL_MARKETPLACE_IDS } from './marketplace-registry'
import { CAPABILITY_MATRIX } from './capabilities'

type ValidationResult = {
  passed: boolean
  checks: { name: string; passed: boolean; detail?: string }[]
}

export function __VALIDATE_MARKETPLACE_BLOCK__(): ValidationResult {
  const checks: ValidationResult['checks'] = []

  function check(name: string, condition: boolean, detail?: string) {
    checks.push({ name, passed: condition, detail: condition ? undefined : detail })
  }

  // §1 Every MARKETPLACE_ID has a registry entry
  for (const id of MARKETPLACE_IDS) {
    check(`registry_entry_${id}`, id in MARKETPLACE_REGISTRY, `Missing registry entry for ${id}`)
  }

  // §2 Every registry entry has all required fields
  for (const id of MARKETPLACE_IDS) {
    const entry = MARKETPLACE_REGISTRY[id]
    check(`fields_${id}_display_name`, !!entry.display_name, `${id} missing display_name`)
    check(`fields_${id}_data_mode`, !!entry.data_mode, `${id} missing data_mode`)
    check(`fields_${id}_ui_color`, !!entry.ui.color, `${id} missing ui.color`)
    check(`fields_${id}_ui_icon`, entry.ui.icon.length === 2, `${id} icon must be 2 chars`)
  }

  // §3 Capability matrix is complete (NxM = 5x6 = 30 cells)
  for (const id of MARKETPLACE_IDS) {
    for (const sub of SUBDOMAINS) {
      const cap = CAPABILITY_MATRIX[id]?.[sub]
      check(
        `capability_${id}_${sub}`,
        cap !== undefined,
        `Missing capability for ${id}.${sub}`,
      )
    }
  }

  // §4 Auto marketplaces must have integration_provider
  for (const id of MARKETPLACE_IDS) {
    const entry = MARKETPLACE_REGISTRY[id]
    if (entry.data_mode === 'auto') {
      check(
        `auto_has_provider_${id}`,
        !!entry.integration_provider,
        `Auto marketplace ${id} must have integration_provider`,
      )
    }
  }

  // §5 Manual/coming_soon marketplaces must NOT have auto capabilities for orders/inventory
  for (const id of MANUAL_MARKETPLACE_IDS) {
    const caps = MARKETPLACE_REGISTRY[id].capabilities
    check(
      `manual_no_auto_orders_${id}`,
      caps.orders !== 'auto',
      `Manual marketplace ${id} cannot have auto orders`,
    )
    check(
      `manual_no_auto_inventory_${id}`,
      caps.inventory !== 'auto',
      `Manual marketplace ${id} cannot have auto inventory`,
    )
  }

  // §6 All marketplaces have consolidated = 'computed'
  for (const id of MARKETPLACE_IDS) {
    check(
      `consolidated_computed_${id}`,
      MARKETPLACE_REGISTRY[id].capabilities.consolidated === 'computed',
      `${id} consolidated must be 'computed'`,
    )
  }

  // §7 RPCs only on auto marketplaces
  for (const id of MARKETPLACE_IDS) {
    const entry = MARKETPLACE_REGISTRY[id]
    if (entry.data_mode !== 'auto') {
      check(
        `no_rpcs_manual_${id}`,
        entry.rpcs.length === 0,
        `Non-auto marketplace ${id} should not have RPCs`,
      )
    }
  }

  // §8 Manual marketplace IDs derived correctly
  const expectedManual = MARKETPLACE_IDS.filter((id) => MARKETPLACE_REGISTRY[id].data_mode !== 'auto')
  check(
    'manual_ids_correct',
    JSON.stringify(MANUAL_MARKETPLACE_IDS) === JSON.stringify(expectedManual),
    `MANUAL_MARKETPLACE_IDS mismatch`,
  )

  return {
    passed: checks.every((c) => c.passed),
    checks,
  }
}
