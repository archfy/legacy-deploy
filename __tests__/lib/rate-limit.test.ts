import { describe, it, expect } from 'vitest'
import { rateLimit, rateLimiters } from '@/lib/rate-limit'

describe('rateLimit', () => {
  let id = 0
  function uniqueId() {
    return `test-${++id}-${Date.now()}`
  }

  it('allows requests within the limit', async () => {
    const key = uniqueId()
    const config = { limit: 3, windowSeconds: 60 }

    expect((await rateLimit(key, config)).success).toBe(true)
    expect((await rateLimit(key, config)).success).toBe(true)
    expect((await rateLimit(key, config)).success).toBe(true)
  })

  it('blocks requests exceeding the limit', async () => {
    const key = uniqueId()
    const config = { limit: 2, windowSeconds: 60 }

    expect((await rateLimit(key, config)).success).toBe(true)
    expect((await rateLimit(key, config)).success).toBe(true)
    expect((await rateLimit(key, config)).success).toBe(false)
    expect((await rateLimit(key, config)).success).toBe(false)
  })

  it('returns correct remaining count', async () => {
    const key = uniqueId()
    const config = { limit: 3, windowSeconds: 60 }

    expect((await rateLimit(key, config)).remaining).toBe(2)
    expect((await rateLimit(key, config)).remaining).toBe(1)
    expect((await rateLimit(key, config)).remaining).toBe(0)
    expect((await rateLimit(key, config)).remaining).toBe(0)
  })

  it('returns the configured limit', async () => {
    const key = uniqueId()
    const result = await rateLimit(key, { limit: 42, windowSeconds: 10 })
    expect(result.limit).toBe(42)
  })

  it('different keys are independent', async () => {
    const key1 = uniqueId()
    const key2 = uniqueId()
    const config = { limit: 1, windowSeconds: 60 }

    expect((await rateLimit(key1, config)).success).toBe(true)
    expect((await rateLimit(key2, config)).success).toBe(true)
    expect((await rateLimit(key1, config)).success).toBe(false)
    expect((await rateLimit(key2, config)).success).toBe(false)
  })

  it('resets after window expires', async () => {
    const key = uniqueId()
    const config = { limit: 1, windowSeconds: 0.05 }

    expect((await rateLimit(key, config)).success).toBe(true)
    expect((await rateLimit(key, config)).success).toBe(false)

    await new Promise((resolve) => setTimeout(resolve, 60))
    expect((await rateLimit(key, config)).success).toBe(true)
  })
})

describe('rateLimiters presets', () => {
  it('api preset allows 60 req', async () => {
    const key = `preset-api-${Date.now()}`
    const result = await rateLimiters.api(key)
    expect(result.success).toBe(true)
    expect(result.limit).toBe(60)
    expect(result.remaining).toBe(59)
  })

  it('write preset allows 20 req', async () => {
    const key = `preset-write-${Date.now()}`
    const result = await rateLimiters.write(key)
    expect(result.limit).toBe(20)
  })

  it('auth preset allows 10 req', async () => {
    const key = `preset-auth-${Date.now()}`
    const result = await rateLimiters.auth(key)
    expect(result.limit).toBe(10)
  })

  it('sync preset allows 5 req', async () => {
    const key = `preset-sync-${Date.now()}`
    const result = await rateLimiters.sync(key)
    expect(result.limit).toBe(5)
  })

  it('webhook preset allows 120 req', async () => {
    const key = `preset-wh-${Date.now()}`
    const result = await rateLimiters.webhook(key)
    expect(result.limit).toBe(120)
  })
})
