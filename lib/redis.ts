// ═══════════════════════════════════════════════════════════════════════
// lib/redis.ts — Upstash Redis singleton
// ═══════════════════════════════════════════════════════════════════════
// Opt-in via UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN env vars.
// When not configured, getRedis() returns null — callers fall back to
// in-memory or DB-based alternatives.
// ═══════════════════════════════════════════════════════════════════════

import { env } from '@/lib/env'
import { Redis } from '@upstash/redis'

let _redis: Redis | null = null
let _checked = false

/**
 * Returns the Upstash Redis client, or null if not configured.
 * Singleton — created once, reused across requests.
 */
export function getRedis(): Redis | null {
  if (_checked) return _redis

  _checked = true
  const url = env.UPSTASH_REDIS_REST_URL
  const token = env.UPSTASH_REDIS_REST_TOKEN

  if (!url || !token) {
    _redis = null
    return null
  }

  _redis = new Redis({ url, token })
  return _redis
}

/**
 * Returns true if Redis is available (env vars configured).
 */
export function isRedisAvailable(): boolean {
  return getRedis() !== null
}
