import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { encryptToken, decryptToken, isEncryptionEnabled, assertEncryptionReady } from '@/lib/integrations/token-crypto'

const TEST_KEY = 'a]3kF9$mPq!7Lx@2rN#5vBwC8dEgHjKl' // 32 chars

describe('token-crypto — encryption disabled (no key, dev/test)', () => {
  beforeEach(() => {
    delete process.env.TOKEN_ENCRYPTION_KEY
    ;(process.env as Record<string,string>).NODE_ENV = 'test'
  })

  it('isEncryptionEnabled returns false', () => {
    expect(isEncryptionEnabled()).toBe(false)
  })

  it('encryptToken passes through plaintext in dev/test', () => {
    expect(encryptToken('my-secret-token')).toBe('my-secret-token')
  })

  it('decryptToken passes through plaintext', () => {
    expect(decryptToken('my-secret-token')).toBe('my-secret-token')
  })

  it('decryptToken throws on encrypted value without key', () => {
    expect(() => decryptToken('enc:v1:aabbcc:ddeeff:112233')).toThrow('TOKEN_ENCRYPTION_KEY not set')
  })

  it('assertEncryptionReady warns but does not throw in dev/test', () => {
    expect(() => assertEncryptionReady()).not.toThrow()
  })
})

describe('token-crypto — PRODUCTION enforcement (no key)', () => {
  beforeEach(() => {
    delete process.env.TOKEN_ENCRYPTION_KEY
    ;(process.env as Record<string,string>).NODE_ENV = 'production'
  })
  afterEach(() => {
    ;(process.env as Record<string,string>).NODE_ENV = 'test'
  })

  it('encryptToken THROWS in production without key', () => {
    expect(() => encryptToken('secret')).toThrow('TOKEN_ENCRYPTION_KEY not set in production')
  })

  it('assertEncryptionReady THROWS in production without key', () => {
    expect(() => assertEncryptionReady()).toThrow('TOKEN_ENCRYPTION_KEY not set in production')
  })
})

describe('token-crypto — encryption enabled', () => {
  beforeEach(() => {
    process.env.TOKEN_ENCRYPTION_KEY = TEST_KEY
    ;(process.env as Record<string,string>).NODE_ENV = 'test'
  })
  afterEach(() => { delete process.env.TOKEN_ENCRYPTION_KEY })

  it('isEncryptionEnabled returns true', () => {
    expect(isEncryptionEnabled()).toBe(true)
  })

  it('encryptToken returns enc:v1: prefixed string', () => {
    const encrypted = encryptToken('test-token')
    expect(encrypted).toMatch(/^enc:v1:[a-f0-9]+:[a-f0-9]+:[a-f0-9]+$/)
  })

  it('encryptToken produces different ciphertext each call (random IV)', () => {
    const a = encryptToken('same-token')
    const b = encryptToken('same-token')
    expect(a).not.toBe(b)
  })

  it('decryptToken recovers original plaintext', () => {
    const token = 'shpat_1234567890abcdef'
    const encrypted = encryptToken(token)
    expect(decryptToken(encrypted)).toBe(token)
  })

  it('roundtrip works with empty string', () => {
    const encrypted = encryptToken('')
    expect(decryptToken(encrypted)).toBe('')
  })

  it('roundtrip works with long tokens', () => {
    const long = 'x'.repeat(4096)
    const encrypted = encryptToken(long)
    expect(decryptToken(encrypted)).toBe(long)
  })

  it('roundtrip works with unicode', () => {
    const token = 'token-café-日本語-🎉'
    const encrypted = encryptToken(token)
    expect(decryptToken(encrypted)).toBe(token)
  })

  it('decryptToken still passes through unencrypted values', () => {
    expect(decryptToken('plain-text-token')).toBe('plain-text-token')
  })

  it('decryptToken throws on malformed encrypted value', () => {
    expect(() => decryptToken('enc:v1:bad')).toThrow('Malformed encrypted token')
  })

  it('decryptToken throws on tampered ciphertext', () => {
    const encrypted = encryptToken('test-token-value-12345')
    const parts = encrypted.split(':')
    parts[4] = '00'.repeat(parts[4].length / 2)
    expect(() => decryptToken(parts.join(':'))).toThrow()
  })

  it('decryptToken throws on tampered auth tag', () => {
    const encrypted = encryptToken('test')
    const parts = encrypted.split(':')
    parts[3] = '00'.repeat(16)
    expect(() => decryptToken(parts.join(':'))).toThrow()
  })

  it('assertEncryptionReady does not throw when key is set', () => {
    expect(() => assertEncryptionReady()).not.toThrow()
  })
})

describe('token-crypto — short key (< 32 chars) treated as disabled', () => {
  beforeEach(() => {
    process.env.TOKEN_ENCRYPTION_KEY = 'short'
    ;(process.env as Record<string,string>).NODE_ENV = 'test'
  })
  afterEach(() => { delete process.env.TOKEN_ENCRYPTION_KEY })

  it('isEncryptionEnabled returns false', () => {
    expect(isEncryptionEnabled()).toBe(false)
  })

  it('encryptToken passes through in dev/test', () => {
    expect(encryptToken('token')).toBe('token')
  })
})

describe('token-crypto — short key in PRODUCTION throws', () => {
  beforeEach(() => {
    process.env.TOKEN_ENCRYPTION_KEY = 'short'
    ;(process.env as Record<string,string>).NODE_ENV = 'production'
  })
  afterEach(() => {
    delete process.env.TOKEN_ENCRYPTION_KEY
    ;(process.env as Record<string,string>).NODE_ENV = 'test'
  })

  it('encryptToken THROWS with short key in production', () => {
    expect(() => encryptToken('secret')).toThrow('TOKEN_ENCRYPTION_KEY not set in production')
  })
})
