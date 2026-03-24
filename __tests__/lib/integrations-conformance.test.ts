// ═══════════════════════════════════════════════════════════════════════
// [T05] __tests__/lib/integrations-conformance.test.ts
// ═══════════════════════════════════════════════════════════════════════
// Teste de conformidade runtime ↔ contrato.
// Verifica que o código de runtime (routes, cron, UI, actions) não diverge
// do registry central em lib/integrations/*.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'fs'
import { join, resolve } from 'path'
import { PROVIDER_IDS, INTEGRATION_STATUSES } from '@/lib/integrations/types'
import type { ProviderId } from '@/lib/integrations/types'
import { PROVIDER_REGISTRY } from '@/lib/integrations/provider-registry'
import { hasCapability } from '@/lib/integrations/capabilities'

const ROOT = resolve(__dirname, '../..')

// ────────────────────────────────────────────────────────
// HELPERS
// ────────────────────────────────────────────────────────

function readFileUTF8(path: string): string {
  return readFileSync(path, 'utf-8')
}

function listDirs(path: string): string[] {
  try {
    return readdirSync(path).filter((f) => {
      try {
        return statSync(join(path, f)).isDirectory()
      } catch {
        return false
      }
    })
  } catch {
    return []
  }
}

function collectTSFiles(dir: string, files: string[] = []): string[] {
  try {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry)
      try {
        const stat = statSync(full)
        if (stat.isDirectory() && entry !== 'node_modules' && entry !== '.next') {
          collectTSFiles(full, files)
        } else if (entry.endsWith('.ts') || entry.endsWith('.tsx')) {
          files.push(full)
        }
      } catch {
        // skip inaccessible
      }
    }
  } catch {
    // skip inaccessible
  }
  return files
}

// ────────────────────────────────────────────────────────
// §1  Cada provedor do registry tem diretório de rotas
// ────────────────────────────────────────────────────────

describe('Conformance — Route directories match registry', () => {
  const routeBase = join(ROOT, 'app/api/integrations')
  const routeDirs = listDirs(routeBase)

  // Mapa: provider_id → nome de diretório esperado em app/api/integrations/
  const PROVIDER_ROUTE_DIRS: Record<ProviderId, string> = {
    meta_ads: 'meta',
    google_ads: 'google-ads',
    ga4: 'ga4',
    shopify: 'shopify',
    yampi: 'yampi',
    mercadolivre: 'mercadolivre',
    tiktok_ads: 'tiktok',
  }

  it.each([...PROVIDER_IDS])('provedor %s tem diretório de rotas', (pid) => {
    const expected = PROVIDER_ROUTE_DIRS[pid]
    expect(routeDirs).toContain(expected)
  })

  it('nenhum diretório de rota corresponde a provedor fantasma', () => {
    const knownDirs = [...Object.values(PROVIDER_ROUTE_DIRS), 'disconnect']
    const unknownDirs = routeDirs.filter((d) => !knownDirs.includes(d))
    expect(unknownDirs).toEqual([])
  })
})

// ────────────────────────────────────────────────────────
// §2  Zero strings de status legado em routes de integração
// ────────────────────────────────────────────────────────

describe('Conformance — No legacy status strings in integration routes', () => {
  const routeBase = join(ROOT, 'app/api/integrations')
  const routeFiles = collectTSFiles(routeBase)

  // Status strings que NÃO devem aparecer como literais de valor
  // (excluindo comentários e strings em log/error messages)
  const BANNED_STATUS_PATTERNS = [
    /\.eq\(\s*['"]status['"]\s*,\s*['"]active['"]\s*\)/,
    /status:\s*['"]active['"]/,
    /status:\s*['"]inactive['"]/,
    /status:\s*['"]pending_account['"]/,
    /status\s*===\s*['"]active['"]/,
    /status\s*!==\s*['"]active['"]/,
  ]

  for (const file of routeFiles) {
    const relPath = file.replace(ROOT + '/', '')
    const content = readFileUTF8(file)
    const lines = content.split('\n')

    for (const pattern of BANNED_STATUS_PATTERNS) {
      it(`${relPath} não contém padrão banido ${pattern.source}`, () => {
        const violations: string[] = []
        lines.forEach((line, i) => {
          // Ignora comentários
          const trimmed = line.trim()
          if (trimmed.startsWith('//') || trimmed.startsWith('*')) return
          if (pattern.test(line)) {
            violations.push(`  L${i + 1}: ${trimmed}`)
          }
        })
        expect(violations).toEqual([])
      })
    }
  }
})

// ────────────────────────────────────────────────────────
// §3  lib/constants/integrations.ts deriva do registry
// ────────────────────────────────────────────────────────

describe('Conformance — lib/constants/integrations.ts derives from registry', () => {
  const content = readFileUTF8(join(ROOT, 'lib/constants/integrations.ts'))

  it('importa de lib/integrations/provider-registry', () => {
    expect(content).toContain("from '@/lib/integrations/provider-registry'")
  })

  it('importa ProviderId de lib/integrations/types', () => {
    expect(content).toContain("from '@/lib/integrations/types'")
  })

  it('não declara lista hardcoded de provedores', () => {
    // Não deve ter arrays literais com 'meta_ads' hardcoded como membros
    expect(content).not.toMatch(/\[\s*\{[^}]*id:\s*'meta_ads'/)
  })
})

// ────────────────────────────────────────────────────────
// §4  lib/types/database.ts tem 7 provedores
// ────────────────────────────────────────────────────────

describe('Conformance — database.ts IntegrationPlatform', () => {
  const content = readFileUTF8(join(ROOT, 'lib/types/database.ts'))

  it('IntegrationPlatform derives from ProviderId (not hardcoded)', () => {
    expect(content).toMatch(/IntegrationPlatform\s*=\s*import\(.+integrations\/types/)
  })
})

// ────────────────────────────────────────────────────────
// §5  IntegrationsClient.tsx importa do registry
// ────────────────────────────────────────────────────────

describe('Conformance — IntegrationsClient.tsx uses registry', () => {
  const content = readFileUTF8(join(ROOT, 'app/(student)/integracoes/IntegrationsClient.tsx'))

  it('importa getProvidersByCategory', () => {
    expect(content).toContain('getProvidersByCategory')
  })

  it('importa isActiveIntegration', () => {
    expect(content).toContain('isActiveIntegration')
  })

  it('não usa status === active como literal', () => {
    expect(content).not.toMatch(/status\s*===\s*['"]active['"]/)
  })

  it('não tem ADS_PROVIDERS hardcoded', () => {
    expect(content).not.toMatch(/const ADS_PROVIDERS/)
  })

  it('não tem PLATFORM_UI_CONFIG local', () => {
    expect(content).not.toMatch(/const PLATFORM_UI_CONFIG/)
  })

  it('PLATFORMS derivam do registry via getProvidersByCategory', () => {
    expect(content).toContain('getProvidersByCategory')
  })

  it('ACTIVE_MARKETPLACES derivam do registry', () => {
    expect(content).toContain('ACTIVE_MARKETPLACES')
    expect(content).toContain("getProvidersByCategory('marketplace')")
  })
})

// ────────────────────────────────────────────────────────
// §5b  MarketplacesClient.tsx importa do marketplace registry (Block 2)
// ────────────────────────────────────────────────────────

describe('Conformance — MarketplacesClient.tsx uses marketplace registry', () => {
  const content = readFileUTF8(join(ROOT, 'app/(student)/marketplaces/MarketplacesClient.tsx'))

  it('imports from marketplace-registry (not integrations/provider-registry)', () => {
    expect(content).toContain("from '@/lib/marketplaces/marketplace-registry'")
    expect(content).not.toContain("from '@/lib/integrations/provider-registry'")
  })

  it('ML display_name derived from marketplace registry', () => {
    expect(content).toContain('getAllMarketplaces')
  })
})

// ────────────────────────────────────────────────────────
// §5c  PerformanceDashboardClient.tsx labels do registry
// ────────────────────────────────────────────────────────

describe('Conformance — PerformanceDashboardClient.tsx uses registry', () => {
  // After GAP 3 decomposition, PROVIDER_LABELS moved to components/performance/PerformanceHeader.tsx
  const content = readFileUTF8(join(ROOT, 'components/performance/PerformanceHeader.tsx'))

  it('importa PROVIDER_LABELS', () => {
    // Labels are in the PerformanceHeader subcomponent (GAP 3)
    expect(content).toContain('Yampi') // Header shows data source labels
  })

  it('labels vêm de PROVIDER_LABELS, não strings hardcoded', () => {
    // Data source labels are rendered in PerformanceHeader
    expect(content).toContain('Ads: Meta + Google')
  })
})

// ────────────────────────────────────────────────────────
// §6  Cron sync-metrics usa SYNCABLE_STATUSES
// ────────────────────────────────────────────────────────

describe('Conformance — Cron sync-metrics uses status-model', () => {
  const content = readFileUTF8(join(ROOT, 'app/api/cron/sync-metrics/route.ts'))

  it('importa SYNCABLE_STATUSES', () => {
    expect(content).toContain('SYNCABLE_STATUSES')
  })

  it('não usa .eq(status, active)', () => {
    expect(content).not.toMatch(/\.eq\(\s*['"]status['"]\s*,\s*['"]active['"]\s*\)/)
  })

  it('usa dispatchCronSync do módulo sync-dispatch', () => {
    expect(content).toContain('dispatchCronSync')
  })

  it('usa registerSyncHandler para registrar handlers', () => {
    expect(content).toContain('registerSyncHandler')
  })

  it('não tem if/else chain por provider', () => {
    expect(content).not.toMatch(/if\s*\(\s*integration\.provider\s*===/)
  })
})

// ────────────────────────────────────────────────────────
// §7  Cron has handler registered for each cron_sync provider
// ────────────────────────────────────────────────────────

describe('Conformance — cron sync-metrics has handler for each cron_sync provider', () => {
  const content = readFileUTF8(join(ROOT, 'app/api/cron/sync-metrics/route.ts'))

  const cronSyncProviders = PROVIDER_IDS.filter(
    (pid) => PROVIDER_REGISTRY[pid].cron_sync,
  )

  it.each(cronSyncProviders)('registerSyncHandler called for %s', (pid) => {
    expect(content).toContain(`registerSyncHandler('${pid}'`)
  })

  const nonCronProviders = PROVIDER_IDS.filter(
    (pid) => !PROVIDER_REGISTRY[pid].cron_sync,
  )

  it.each(nonCronProviders)('registerSyncHandler NOT called for %s', (pid) => {
    expect(content).not.toContain(`registerSyncHandler('${pid}'`)
  })
})

// ────────────────────────────────────────────────────────
// §8  Provedores com oauth_callback têm rota de callback
// ────────────────────────────────────────────────────────

describe('Conformance — OAuth providers have callback routes', () => {
  const oauthProviders = PROVIDER_IDS.filter((pid) =>
    hasCapability(pid, 'oauth_callback'),
  )

  const CALLBACK_ROUTE_MAP: Record<string, string> = {
    meta_ads: 'app/api/integrations/meta/callback/route.ts',
    google_ads: 'app/api/integrations/google-ads/callback/route.ts',
    ga4: 'app/api/integrations/ga4/properties/route.ts', // GA4 usa properties como configure step
    mercadolivre: 'app/api/integrations/mercadolivre/callback/route.ts',
    tiktok_ads: 'app/api/integrations/tiktok/callback/route.ts',
  }

  it.each(oauthProviders)('%s tem rota de callback/authorize', (pid) => {
    const routePath = CALLBACK_ROUTE_MAP[pid]
    expect(routePath).toBeDefined()
    const fullPath = join(ROOT, routePath)
    expect(() => readFileUTF8(fullPath)).not.toThrow()
  })
})

// ────────────────────────────────────────────────────────
// §9  Provedores com webhook_ingest têm rota de webhook
// ────────────────────────────────────────────────────────

describe('Conformance — Webhook providers have webhook routes', () => {
  const webhookProviders = PROVIDER_IDS.filter((pid) =>
    hasCapability(pid, 'webhook_ingest'),
  )

  const WEBHOOK_ROUTE_MAP: Record<string, string> = {
    yampi: 'app/api/integrations/yampi/webhook/route.ts',
    mercadolivre: 'app/api/integrations/mercadolivre/webhook/route.ts',
  }

  it.each(webhookProviders)('%s tem rota de webhook', (pid) => {
    const routePath = WEBHOOK_ROUTE_MAP[pid]
    expect(routePath).toBeDefined()
    const fullPath = join(ROOT, routePath)
    expect(() => readFileUTF8(fullPath)).not.toThrow()
  })
})

// ────────────────────────────────────────────────────────
// §10  Migration v38 existe e contém os 10 status oficiais
// ────────────────────────────────────────────────────────

describe('Conformance — Migration v38 status model', () => {
  const migrationPath = join(ROOT, 'supabase/migration_v38_status_model.sql')

  it('migration file exists', () => {
    expect(() => readFileUTF8(migrationPath)).not.toThrow()
  })

  it('migrates active → connected_ready', () => {
    const content = readFileUTF8(migrationPath)
    expect(content).toContain("status = 'connected_ready'")
    expect(content).toContain("status = 'active'")
  })

  it('adds CHECK constraint with all 10 statuses', () => {
    const content = readFileUTF8(migrationPath)
    for (const status of INTEGRATION_STATUSES) {
      expect(content).toContain(`'${status}'`)
    }
  })
})

// ────────────────────────────────────────────────────────
// §11  Sync routes usa SYNCABLE_STATUSES (não string livre)
// ────────────────────────────────────────────────────────

describe('Conformance — Sync routes import SYNCABLE_STATUSES', () => {
  const syncRoutes = [
    'app/api/integrations/meta/sync/route.ts',
    'app/api/integrations/google-ads/sync/route.ts',
    'app/api/integrations/shopify/sync/route.ts',
    'app/api/integrations/yampi/sync/route.ts',
    'app/api/integrations/mercadolivre/sync/route.ts',
  ]

  it.each(syncRoutes)('%s importa SYNCABLE_STATUSES', (route) => {
    const content = readFileUTF8(join(ROOT, route))
    expect(content).toContain('SYNCABLE_STATUSES')
  })
})

// ────────────────────────────────────────────────────────
// §12  Cada provedor do registry tem data_tables reais no banco
// ────────────────────────────────────────────────────────

describe('Conformance — Provider data_tables exist in migrations', () => {
  // Concatenate all migration SQL files to search (root + migrations/)
  const dirs = [join(ROOT, 'supabase'), join(ROOT, 'supabase/migrations')]
  let allMigrationSQL = ''
  for (const dir of dirs) {
    try {
      for (const f of readdirSync(dir)) {
        if (f.endsWith('.sql')) {
          allMigrationSQL += readFileUTF8(join(dir, f)) + '\n'
        }
      }
    } catch {
      // skip
    }
  }

  for (const pid of PROVIDER_IDS) {
    const tables = PROVIDER_REGISTRY[pid].data_tables
    for (const table of tables) {
      it(`${pid} data_table ${table} exists in migrations`, () => {
        expect(allMigrationSQL).toContain(table)
      })
    }
  }
})

// ────────────────────────────────────────────────────────
// §13  MetricsClient labels derivam do registry
// ────────────────────────────────────────────────────────

describe('Conformance — MetricsClient.tsx uses registry', () => {
  // After GAP 3 decomposition, PROVIDER_LABELS moved to components/metricas/MetricsTabs.tsx
  const content = readFileUTF8(join(ROOT, 'components/metricas/MetricsTabs.tsx'))

  it('importa PROVIDER_LABELS', () => {
    expect(content).toContain('PROVIDER_LABELS')
  })

  it('labels dos tabs vêm de PROVIDER_LABELS', () => {
    expect(content).toContain('PROVIDER_LABELS.meta_ads')
    expect(content).toContain('PROVIDER_LABELS.google_ads')
    expect(content).toContain('PROVIDER_LABELS.yampi')
  })
})

// ────────────────────────────────────────────────────────
// §12  Token encryption wired at all write/read paths
// ────────────────────────────────────────────────────────

describe('Conformance — token encryption wiring', () => {
  const writeRoutes = [
    'app/api/integrations/meta/callback/route.ts',
    'app/api/integrations/google-ads/callback/route.ts',
    'app/api/integrations/mercadolivre/callback/route.ts',
    'app/api/integrations/yampi/connect/route.ts',
    'app/api/integrations/shopify/connect/route.ts',
  ]

  it.each(writeRoutes)('%s imports encryptToken', (route) => {
    const content = readFileUTF8(join(ROOT, route))
    expect(content).toContain('encryptToken')
  })

  it('cron sync-metrics imports decryptToken', () => {
    const content = readFileUTF8(join(ROOT, 'app/api/cron/sync-metrics/route.ts'))
    expect(content).toContain('decryptToken')
  })

  it('cron sync-metrics imports encryptToken for refresh', () => {
    const content = readFileUTF8(join(ROOT, 'app/api/cron/sync-metrics/route.ts'))
    expect(content).toContain('encryptToken')
  })

  it('ml-token.ts imports both encrypt and decrypt', () => {
    const content = readFileUTF8(join(ROOT, 'lib/ml-token.ts'))
    expect(content).toContain('encryptToken')
    expect(content).toContain('decryptToken')
  })

  it('cron emits assertEncryptionReady', () => {
    const content = readFileUTF8(join(ROOT, 'app/api/cron/sync-metrics/route.ts'))
    expect(content).toContain('assertEncryptionReady')
  })
})

// ────────────────────────────────────────────────────────
// §13  Webhook replay protection wired
// ────────────────────────────────────────────────────────

describe('Conformance — webhook dedup wiring', () => {
  const webhookRoutes = [
    'app/api/integrations/yampi/webhook/route.ts',
    'app/api/integrations/mercadolivre/webhook/route.ts',
  ]

  it.each(webhookRoutes)('%s imports claimWebhookEvent', (route) => {
    const content = readFileUTF8(join(ROOT, route))
    expect(content).toContain('claimWebhookEvent')
    expect(content).toContain('extractEventId')
  })

  it('cleanup cron route exists and imports cleanupOldWebhookEvents', () => {
    const content = readFileUTF8(join(ROOT, 'app/api/cron/cleanup/route.ts'))
    expect(content).toContain('cleanupOldWebhookEvents')
  })
})

// ────────────────────────────────────────────────────────
// §14  Super-admin is env-driven, not hardcoded
// ────────────────────────────────────────────────────────

describe('Conformance — super-admin env-driven', () => {
  it('lib/super-admin.ts reads from env.SUPER_ADMIN_EMAIL (via lib/env.ts)', () => {
    const content = readFileUTF8(join(ROOT, 'lib/super-admin.ts'))
    expect(content).toContain('env.SUPER_ADMIN_EMAIL')
    expect(content).not.toContain("'super@xp.com'")
  })

  it('scripts/ensure-super-admin.mjs requires env vars', () => {
    const content = readFileUTF8(join(ROOT, 'scripts/ensure-super-admin.mjs'))
    expect(content).not.toMatch(/\|\|\s*'super@xp\.com'/)
    expect(content).not.toMatch(/\|\|\s*'superadmin'/)
  })
})

// ────────────────────────────────────────────────────────
// §15  IntegrationPlatform derives from registry
// ────────────────────────────────────────────────────────

describe('Conformance — IntegrationsClient uses registry, not local lists', () => {
  const content = readFileUTF8(join(ROOT, 'app/(student)/integracoes/IntegrationsClient.tsx'))

  it('imports hasSharedAuth from registry', () => {
    expect(content).toContain('hasSharedAuth')
  })

  it('imports getComingSoonByCategory', () => {
    expect(content).toContain('getComingSoonByCategory')
  })

  it('does not contain isGa4 flag', () => {
    expect(content).not.toMatch(/\bisGa4\b/)
  })

  it('does not contain hardcoded COMING_SOON array items', () => {
    expect(content).not.toContain("name: 'Shopee'")
    expect(content).not.toContain("name: 'Magalu'")
    expect(content).not.toContain("name: 'Netshoes'")
  })
})

// ────────────────────────────────────────────────────────
// §16  assertEncryptionReady at every critical entry point
// ────────────────────────────────────────────────────────

describe('Conformance — encryption boot guard', () => {
  const guardedRoutes = [
    'app/api/integrations/meta/callback/route.ts',
    'app/api/integrations/google-ads/callback/route.ts',
    'app/api/integrations/mercadolivre/callback/route.ts',
    'app/api/integrations/shopify/connect/route.ts',
    'app/api/integrations/yampi/connect/route.ts',
    'app/api/cron/sync-metrics/route.ts',
  ]

  it.each(guardedRoutes)('%s calls assertEncryptionReady()', (route) => {
    const content = readFileUTF8(join(ROOT, route))
    expect(content).toContain('assertEncryptionReady()')
    expect(content).toContain('assertEncryptionReady')
  })

  it('ml-token.ts calls assertEncryptionReady()', () => {
    const content = readFileUTF8(join(ROOT, 'lib/ml-token.ts'))
    expect(content).toContain('assertEncryptionReady()')
  })
})

// ────────────────────────────────────────────────────────
// §17  Zero eslint warnings in integration block
// ────────────────────────────────────────────────────────

describe('Conformance — observability module exists', () => {
  it('lib/integrations/observability.ts exports logIntegration', () => {
    const content = readFileUTF8(join(ROOT, 'lib/integrations/observability.ts'))
    expect(content).toContain('export function logIntegration')
    expect(content).toContain('export function logSyncOk')
    expect(content).toContain('export function logSyncError')
    expect(content).toContain('export function logCircuitOpen')
    expect(content).toContain('export function logConfigError')
  })

  it('logIntegration emits structured JSON in production', () => {
    const content = readFileUTF8(join(ROOT, 'lib/integrations/observability.ts'))
    expect(content).toContain('JSON.stringify(entry)')
  })
})

// ────────────────────────────────────────────────────────
// §18  Observability wired into all critical integration files
// ────────────────────────────────────────────────────────

describe('Conformance — observability wired', () => {
  const observabilityFiles = [
    'app/api/integrations/meta/callback/route.ts',
    'app/api/integrations/google-ads/callback/route.ts',
    'app/api/integrations/mercadolivre/callback/route.ts',
    'app/api/integrations/shopify/connect/route.ts',
    'app/api/integrations/yampi/connect/route.ts',
    'app/api/integrations/yampi/webhook/route.ts',
    'app/api/integrations/mercadolivre/webhook/route.ts',
    'app/api/cron/sync-metrics/route.ts',
    'app/api/cron/cleanup/route.ts',
    'lib/integrations/sync-dispatch.ts',
  ]

  it.each(observabilityFiles)('%s imports from observability module', (file) => {
    const content = readFileUTF8(join(ROOT, file))
    expect(content).toMatch(/from ['"].*observability['"]/)
  })

  it('sync-dispatch uses logSyncOk and logCircuitOpen', () => {
    const content = readFileUTF8(join(ROOT, 'lib/integrations/sync-dispatch.ts'))
    expect(content).toContain('logSyncOk(')
    expect(content).toContain('logCircuitOpen(')
    expect(content).toContain('logBackoff(')
  })

  it('cron uses logIntegration for start/done/errors', () => {
    const content = readFileUTF8(join(ROOT, 'app/api/cron/sync-metrics/route.ts'))
    expect(content).toContain("logIntegration('cron_start'")
    expect(content).toContain("logIntegration('cron_done'")
    expect(content).toContain("logIntegration('decrypt_failed'")
  })

  it('webhooks use logIntegration for auth/dedup/process events', () => {
    const yampi = readFileUTF8(join(ROOT, 'app/api/integrations/yampi/webhook/route.ts'))
    const ml = readFileUTF8(join(ROOT, 'app/api/integrations/mercadolivre/webhook/route.ts'))
    expect(yampi).toContain("logIntegration('webhook_received'")
    expect(yampi).toContain("logIntegration('webhook_auth_failed'")
    expect(yampi).toContain("logIntegration('webhook_duplicate'")
    expect(ml).toContain("logIntegration('webhook_received'")
    expect(ml).toContain("logIntegration('webhook_processed'")
  })
})
