// ═══════════════════════════════════════════════════════════════════════
// lib/integrations/token-crypto.ts
// ═══════════════════════════════════════════════════════════════════════
// AES-256-GCM encryption for OAuth tokens stored in workspace_integrations.
//
// POLICY:
//   production  → TOKEN_ENCRYPTION_KEY required. encryptToken() throws without it.
//   dev/test    → passthrough if key absent (backward compat for local dev).
//
// Encrypted format: "enc:v1:<iv_hex>:<auth_tag_hex>:<ciphertext_hex>"
// ═══════════════════════════════════════════════════════════════════════

import { env } from '@/lib/env'
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12
const PREFIX = 'enc:v1:'

function isProduction(): boolean {
  return process.env.NODE_ENV === 'production'
}

function getKey(): Buffer | null {
  const raw = env.TOKEN_ENCRYPTION_KEY
  if (!raw || raw.length < 32) return null
  return Buffer.from(raw.slice(0, 32), 'utf-8')
}

function isEncrypted(value: string): boolean {
  return value.startsWith(PREFIX)
}

/**
 * Require encryption key. Throws in production if missing.
 * In dev/test, returns null (passthrough mode).
 */
function requireKey(): Buffer | null {
  const key = getKey()
  if (!key && isProduction()) {
    throw new Error(
      '[SECURITY] TOKEN_ENCRYPTION_KEY not set in production. ' +
      'Refusing to store tokens in plaintext. ' +
      'Set TOKEN_ENCRYPTION_KEY (32+ chars) in your environment.',
    )
  }
  return key
}

/**
 * Encrypt a token for storage.
 *
 * - Production: REQUIRES TOKEN_ENCRYPTION_KEY. Throws if missing.
 * - Dev/test: passthrough if key absent.
 */
export function encryptToken(plaintext: string): string {
  const key = requireKey()
  if (!key) return plaintext // dev/test only

  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, key, iv)

  let encrypted = cipher.update(plaintext, 'utf-8', 'hex')
  encrypted += cipher.final('hex')

  const authTag = cipher.getAuthTag().toString('hex')

  return `${PREFIX}${iv.toString('hex')}:${authTag}:${encrypted}`
}

/**
 * Decrypt a token read from storage.
 *
 * - If the value has no enc:v1: prefix, returns it unchanged (legacy or dev data).
 * - If the value IS encrypted but key is missing: throws.
 * - If decryption fails (wrong key, tampered data): throws.
 */
export function decryptToken(value: string): string {
  if (!isEncrypted(value)) return value

  const key = getKey()
  if (!key) {
    throw new Error('TOKEN_ENCRYPTION_KEY not set but encrypted token found. Cannot decrypt.')
  }

  const parts = value.slice(PREFIX.length).split(':')
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted token')
  }

  const [ivHex, authTagHex, ciphertextHex] = parts

  const iv = Buffer.from(ivHex, 'hex')
  const authTag = Buffer.from(authTagHex, 'hex')

  const decipher = createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(authTag)

  let decrypted = decipher.update(ciphertextHex, 'hex', 'utf-8')
  decrypted += decipher.final('utf-8')

  return decrypted
}

/**
 * Returns true if token encryption is enabled.
 */
export function isEncryptionEnabled(): boolean {
  return getKey() !== null
}

/**
 * Asserts encryption is properly configured. Call at startup.
 * Production: throws if key is missing.
 * Dev/test: warns.
 */
export function assertEncryptionReady(): void {
  if (isEncryptionEnabled()) return

  if (isProduction()) {
    throw new Error(
      '[SECURITY] TOKEN_ENCRYPTION_KEY not set in production. ' +
      'OAuth tokens cannot be stored safely. Aborting.',
    )
  }

  // In dev/test, this is acceptable — structured log only in modules that import observability
}
