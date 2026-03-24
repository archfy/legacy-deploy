// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/rate-limit.ts
// Rate limiter with DB persistence for resilience between restarts.
//
// Strategy: in-memory Map as hot cache + Supabase social_rate_limit_state
// as persistent backing. On startup, loads from DB. On consume, writes
// through to DB. On restart, counters survive.
// ═══════════════════════════════════════════════════════════════════════

import { fetchRateLimitState, upsertRateLimitState } from './db'
import { logScan } from './scan-observability'

const MAX_REQUESTS_PER_HOUR = parseInt(process.env.SL_RATE_LIMIT_PER_HOUR ?? '200', 10)
const WINDOW_MS = 3600_000

// In-memory hot cache (fast path)
const memCache = new Map<string, { count: number; windowStart: number }>()

/**
 * Load rate limit state from DB (cold start recovery).
 * Called lazily on first canProceed check per workspace.
 */
async function loadFromDb(workspaceId: string): Promise<{ count: number; windowStart: number } | null> {
  try {
    const { data } = await fetchRateLimitState(workspaceId)
    if (!data) return null
    const row = data as Record<string, unknown>
    const windowStart = new Date(row.window_start as string).getTime()
    const count = (row.request_count as number) ?? 0
    // Only use if window is still valid
    if (Date.now() - windowStart < WINDOW_MS) {
      return { count, windowStart }
    }
    return null // expired window
  } catch {
    return null // DB unavailable — fall back to fresh window
  }
}

/**
 * Persist rate limit state to DB (write-through).
 */
async function persistToDb(workspaceId: string, state: { count: number; windowStart: number }): Promise<void> {
  try {
    await upsertRateLimitState(workspaceId, new Date(state.windowStart).toISOString(), state.count)
  } catch {
    // Non-critical: if DB write fails, in-memory state still works
  }
}

/** Check if a workspace can proceed with a scan request */
export async function canProceed(workspaceId: string): Promise<boolean> {
  const now = Date.now()
  let entry = memCache.get(workspaceId)

  // Cold start: try loading from DB
  if (!entry) {
    const dbState = await loadFromDb(workspaceId)
    if (dbState) {
      entry = dbState
      memCache.set(workspaceId, entry)
    }
  }

  // No entry or expired window → fresh window
  if (!entry || now - entry.windowStart > WINDOW_MS) {
    memCache.set(workspaceId, { count: 0, windowStart: now })
    return true
  }

  return entry.count < MAX_REQUESTS_PER_HOUR
}

/** Consume one request from the rate limit budget */
export async function consume(workspaceId: string): Promise<void> {
  const now = Date.now()
  let entry = memCache.get(workspaceId)
  if (!entry || now - entry.windowStart > WINDOW_MS) {
    entry = { count: 0, windowStart: now }
    memCache.set(workspaceId, entry)
  }
  entry.count++

  // Write-through to DB for persistence
  await persistToDb(workspaceId, entry)
}

/** Sync variant for tests that don't need DB persistence */
export function canProceedSync(workspaceId: string): boolean {
  const now = Date.now()
  const entry = memCache.get(workspaceId)
  if (!entry || now - entry.windowStart > WINDOW_MS) {
    memCache.set(workspaceId, { count: 0, windowStart: now })
    return true
  }
  return entry.count < MAX_REQUESTS_PER_HOUR
}

/** Sync consume for tests */
export function consumeSync(workspaceId: string): void {
  const now = Date.now()
  let entry = memCache.get(workspaceId)
  if (!entry || now - entry.windowStart > WINDOW_MS) {
    entry = { count: 0, windowStart: now }
    memCache.set(workspaceId, entry)
  }
  entry.count++
}

/** Reset counters (for testing) */
export function resetRateLimits(): void {
  memCache.clear()
}

/** Retry with exponential backoff */
export async function withRetry<T>(
  fn: () => Promise<T>,
  opts: { maxAttempts?: number; baseDelayMs?: number; maxDelayMs?: number } = {},
): Promise<T> {
  const maxAttempts = opts.maxAttempts ?? 3
  const baseDelay = opts.baseDelayMs ?? 1000
  const maxDelay = opts.maxDelayMs ?? 30000
  let lastError: Error | undefined

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn()
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
      if (attempt === maxAttempts) break
      const delay = Math.min(baseDelay * Math.pow(2, attempt - 1) + Math.random() * 500, maxDelay)
      logScan('social_scan_retry', { data: { attempt, delay_ms: Math.round(delay), error: lastError.message } })
      await new Promise(r => setTimeout(r, delay))
    }
  }
  throw lastError
}

export const RATE_LIMIT_CONFIG = { MAX_REQUESTS_PER_HOUR, WINDOW_MS }
