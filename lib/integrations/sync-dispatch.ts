// ═══════════════════════════════════════════════════════════════════════
// lib/integrations/sync-dispatch.ts
// ═══════════════════════════════════════════════════════════════════════
// Cron sync dispatch governed by the provider registry.
//
// Features:
//   - Error classification: transient / permanent / token_expired
//   - Status callback: writes sync_ok / sync_error_* / token_expired to DB
//   - Circuit breaker + cross-run back-off
//   - Concurrent dispatch with Promise.allSettled batches
// ═══════════════════════════════════════════════════════════════════════

import type { ProviderId } from './types'
import { PROVIDER_IDS } from './types'
import { PROVIDER_REGISTRY, isValidProviderId } from './provider-registry'
import type { IntegrationStatus } from './types'
import { logSyncOk, logCircuitOpen, logBackoff, logIntegration } from './observability'

export type SyncIntegrationRow = {
  workspace_id: string
  provider: string
  access_token: string | null
  account_id: string | null
  refresh_token: string | null
  token_expires_at: string | null
}

export type SyncHandler = (
  wsId: string,
  integration: SyncIntegrationRow,
  dateFrom: string,
  dateTo: string,
) => Promise<number>

export type StatusCallback = (
  wsId: string,
  provider: string,
  status: IntegrationStatus,
) => Promise<void>

// ── Error classification ──

const TRANSIENT_PATTERNS = [
  /429/i, /rate.?limit/i, /too many/i,
  /503/i, /502/i, /504/i, /service.?unavailable/i, /gateway/i,
  /timeout/i, /timed.?out/i, /ETIMEDOUT/i, /ECONNRESET/i, /ECONNREFUSED/i,
  /network/i, /socket/i, /fetch.?failed/i,
  /temporarily/i, /retry/i, /overloaded/i,
]

const TOKEN_PATTERNS = [
  /token.*expir/i, /expir.*token/i,
  /401/i, /unauthorized/i,
  /invalid.*token/i, /token.*invalid/i,
  /revoked/i, /access.*denied/i,
  /INT-PROVIDER-003/i, /INT-AUTH-001/i,
  /refresh.*fail/i, /no.?refresh/i,
]

export function classifySyncError(err: unknown): 'sync_error_transient' | 'sync_error_permanent' | 'token_expired' {
  const msg = err instanceof Error ? err.message : String(err)
  for (const pat of TOKEN_PATTERNS) { if (pat.test(msg)) return 'token_expired' }
  for (const pat of TRANSIENT_PATTERNS) { if (pat.test(msg)) return 'sync_error_transient' }
  return 'sync_error_permanent'
}

// ── Handler registry ──

const handlers = new Map<ProviderId, SyncHandler>()

export function registerSyncHandler(providerId: ProviderId, handler: SyncHandler): void {
  handlers.set(providerId, handler)
}

export function getSyncHandler(providerId: ProviderId): SyncHandler | null {
  return handlers.get(providerId) ?? null
}

export function validateSyncHandlers(): ProviderId[] {
  return PROVIDER_IDS.filter(
    (pid) => PROVIDER_REGISTRY[pid].cron_sync && !handlers.has(pid),
  )
}

// ── Cross-run back-off ──

type BackoffEntry = { consecutiveFailedRuns: number; backoffUntil: number }
const backoffState = new Map<string, BackoffEntry>()
const BACKOFF_BASE_MS = 30 * 60 * 1000
const BACKOFF_MAX_MS = 6 * 60 * 60 * 1000

function getBackoffMs(n: number): number {
  return Math.min(BACKOFF_BASE_MS * Math.pow(2, n - 1), BACKOFF_MAX_MS)
}

export function getProviderBackoff(provider: string): number | null {
  const e = backoffState.get(provider)
  if (!e) return null
  const r = e.backoffUntil - Date.now()
  return r > 0 ? r : null
}

export function clearProviderBackoff(provider: string): void {
  backoffState.delete(provider)
}

// ── Circuit breaker ──

const CIRCUIT_BREAKER_THRESHOLD = 3

type CircuitState = { failures: number; open: boolean; lastError: string | null }

export type SyncResult = {
  results: Record<string, number>
  errors: string[]
  circuitsBroken: string[]
  backedOff: string[]
  statusUpdates: { wsId: string; provider: string; status: string }[]
}

export async function dispatchCronSync(
  integrations: SyncIntegrationRow[],
  dateFrom: string,
  dateTo: string,
  concurrency = 5,
  onStatus?: StatusCallback,
): Promise<SyncResult> {
  const circuits = new Map<string, CircuitState>()
  function getCircuit(p: string): CircuitState {
    let c = circuits.get(p)
    if (!c) { c = { failures: 0, open: false, lastError: null }; circuits.set(p, c) }
    return c
  }

  const byWorkspace = new Map<string, SyncIntegrationRow[]>()
  for (const int of integrations) {
    const list = byWorkspace.get(int.workspace_id) ?? []
    list.push(int)
    byWorkspace.set(int.workspace_id, list)
  }

  type Task = { wsId: string; provider: string; handler: SyncHandler; integration: SyncIntegrationRow }
  const tasks: Task[] = []
  const backedOff: string[] = []

  for (const [wsId, wsIntegrations] of byWorkspace) {
    for (const integration of wsIntegrations) {
      if (!isValidProviderId(integration.provider)) continue
      if (!PROVIDER_REGISTRY[integration.provider].cron_sync) continue
      const remaining = getProviderBackoff(integration.provider)
      if (remaining !== null) {
        if (!backedOff.includes(integration.provider)) {
          backedOff.push(integration.provider)
          logBackoff(integration.provider, Math.round(remaining / 60000), backoffState.get(integration.provider)?.consecutiveFailedRuns ?? 0)
        }
        continue
      }
      const handler = handlers.get(integration.provider)
      if (!handler) {
        logIntegration('handler_missing', { level: 'warn', provider: integration.provider, message: 'cron_sync=true but no handler registered' })
        continue
      }
      tasks.push({ wsId, provider: integration.provider, handler, integration })
    }
  }

  const results: Record<string, number> = {}
  const errors: string[] = []
  const statusUpdates: { wsId: string; provider: string; status: string }[] = []
  const providersSucceeded = new Set<string>()

  for (let i = 0; i < tasks.length; i += concurrency) {
    const batch = tasks.slice(i, i + concurrency)
    const settled = await Promise.allSettled(
      batch.map(async (task) => {
        const circuit = getCircuit(task.provider)
        if (circuit.open) return { provider: task.provider, wsId: task.wsId, synced: 0, skipped: true }

        try {
          const synced = await task.handler(task.wsId, task.integration, dateFrom, dateTo)
          circuit.failures = 0
          providersSucceeded.add(task.provider)
          const st: IntegrationStatus = 'sync_ok'
          statusUpdates.push({ wsId: task.wsId, provider: task.provider, status: st })
          if (onStatus) { try { await onStatus(task.wsId, task.provider, st) } catch { /* non-fatal */ } }
          return { provider: task.provider, wsId: task.wsId, synced, skipped: false }
        } catch (err) {
          circuit.failures++
          circuit.lastError = err instanceof Error ? err.message : String(err)
          const failSt = classifySyncError(err)
          statusUpdates.push({ wsId: task.wsId, provider: task.provider, status: failSt })
          if (onStatus) { try { await onStatus(task.wsId, task.provider, failSt) } catch { /* non-fatal */ } }
          if (circuit.failures >= CIRCUIT_BREAKER_THRESHOLD) {
            circuit.open = true
            logCircuitOpen(task.provider, circuit.failures, circuit.lastError ?? 'unknown')
          }
          throw err
        }
      }),
    )

    for (const result of settled) {
      if (result.status === 'fulfilled') {
        const { provider, wsId, synced, skipped } = result.value
        if (!skipped) {
          results[provider] = (results[provider] ?? 0) + synced
          logSyncOk(provider, wsId, synced)
        }
      } else {
        errors.push(String(result.reason))
      }
    }
  }

  const circuitsBroken: string[] = []
  for (const [provider, state] of circuits) {
    if (state.open) {
      circuitsBroken.push(provider)
      const prev = backoffState.get(provider)
      const n = (prev?.consecutiveFailedRuns ?? 0) + 1
      backoffState.set(provider, { consecutiveFailedRuns: n, backoffUntil: Date.now() + getBackoffMs(n) })
    }
  }
  for (const provider of providersSucceeded) {
    if (backoffState.has(provider)) backoffState.delete(provider)
  }

  return { results, errors, circuitsBroken, backedOff, statusUpdates }
}
