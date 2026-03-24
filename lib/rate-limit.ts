// ═══════════════════════════════════════════════════════════════════════
// Rate Limiter — Upstash Redis (distributed) with in-memory fallback
// ═══════════════════════════════════════════════════════════════════════
// Uses @upstash/ratelimit when UPSTASH_REDIS_REST_URL is configured.
// Falls back to in-memory sliding window for local dev / single instance.
// ═══════════════════════════════════════════════════════════════════════

import { Ratelimit } from '@upstash/ratelimit'
import { getRedis } from '@/lib/redis'

// ── Types ──

export type RateLimitConfig = {
  /** Max requests per window */
  limit: number
  /** Window duration in seconds */
  windowSeconds: number
}

export type RateLimitResult = {
  success: boolean
  limit: number
  remaining: number
  resetAt: number
}

// ── Upstash limiter cache (one per config fingerprint) ──

const upstashLimiters = new Map<string, Ratelimit>()

function getUpstashLimiter(config: RateLimitConfig): Ratelimit | null {
  const redis = getRedis()
  if (!redis) return null

  const key = `${config.limit}:${config.windowSeconds}`
  let limiter = upstashLimiters.get(key)
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(config.limit, `${config.windowSeconds} s`),
      prefix: 'rl',
    })
    upstashLimiters.set(key, limiter)
  }
  return limiter
}

// ── In-memory fallback ──

type RateEntry = { count: number; resetAt: number }
const memStore = new Map<string, RateEntry>()

let cleanupInterval: ReturnType<typeof setInterval> | null = null
function ensureCleanup() {
  if (cleanupInterval) return
  cleanupInterval = setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of memStore) {
      if (now > entry.resetAt) memStore.delete(key)
    }
  }, 60_000)
  if (typeof cleanupInterval === 'object' && 'unref' in cleanupInterval) {
    cleanupInterval.unref()
  }
}

function memoryRateLimit(identifier: string, config: RateLimitConfig): RateLimitResult {
  ensureCleanup()
  const now = Date.now()
  const entry = memStore.get(identifier)

  if (!entry || now > entry.resetAt) {
    const resetAt = now + config.windowSeconds * 1000
    memStore.set(identifier, { count: 1, resetAt })
    return { success: true, limit: config.limit, remaining: config.limit - 1, resetAt }
  }

  entry.count++
  if (entry.count > config.limit) {
    return { success: false, limit: config.limit, remaining: 0, resetAt: entry.resetAt }
  }
  return { success: true, limit: config.limit, remaining: config.limit - entry.count, resetAt: entry.resetAt }
}

// ── Public API ──

/**
 * Rate limit a request. Uses Upstash Redis if configured, otherwise in-memory.
 */
export async function rateLimit(
  identifier: string,
  config: RateLimitConfig = { limit: 60, windowSeconds: 60 },
): Promise<RateLimitResult> {
  const upstash = getUpstashLimiter(config)

  if (upstash) {
    const result = await upstash.limit(identifier)
    return {
      success: result.success,
      limit: result.limit,
      remaining: result.remaining,
      resetAt: result.reset,
    }
  }

  return memoryRateLimit(identifier, config)
}

/**
 * Synchronous rate limit — always uses in-memory (for middleware/edge).
 */
export function rateLimitSync(
  identifier: string,
  config: RateLimitConfig = { limit: 60, windowSeconds: 60 },
): RateLimitResult {
  return memoryRateLimit(identifier, config)
}

/**
 * Pre-configured rate limiters for common API patterns.
 */
export const rateLimiters = {
  /** General API: 60 req/min */
  api: (id: string) => rateLimit(id, { limit: 60, windowSeconds: 60 }),

  /** Write operations: 20 req/min */
  write: (id: string) => rateLimit(`write:${id}`, { limit: 20, windowSeconds: 60 }),

  /** Auth attempts: 10 req/min */
  auth: (id: string) => rateLimit(`auth:${id}`, { limit: 10, windowSeconds: 60 }),

  /** Sync/heavy operations: 5 req/min */
  sync: (id: string) => rateLimit(`sync:${id}`, { limit: 5, windowSeconds: 60 }),

  /** Webhook ingestion: 120 req/min */
  webhook: (id: string) => rateLimit(`wh:${id}`, { limit: 120, windowSeconds: 60 }),
} as const
