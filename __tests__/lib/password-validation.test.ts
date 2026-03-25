// ═══════════════════════════════════════════════════════════════════════
// __tests__/lib/password-validation.test.ts
// ═══════════════════════════════════════════════════════════════════════
// Tests for password validation rules used in the auth flow.
// These rules mirror the constraints enforced by the cadastro (sign-up)
// and login forms throughout the application.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'

// ── Password validation logic (mirrors app auth form rules) ──

const MIN_PASSWORD_LENGTH = 8

type ValidationResult = { valid: boolean; error?: string }

function validatePassword(password: string): ValidationResult {
  if (!password || password.length === 0) {
    return { valid: false, error: 'Senha é obrigatória' }
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { valid: false, error: `Senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres` }
  }
  return { valid: true }
}

function validatePasswordConfirmation(
  password: string,
  confirmation: string,
): ValidationResult {
  if (password !== confirmation) {
    return { valid: false, error: 'Senhas não coincidem' }
  }
  return { valid: true }
}

function validateEmail(email: string): ValidationResult {
  if (!email || email.trim().length === 0) {
    return { valid: false, error: 'Email é obrigatório' }
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email.trim())) {
    return { valid: false, error: 'Email inválido' }
  }
  return { valid: true }
}

describe('password validation rules', () => {
  it('rejects passwords shorter than 8 characters', () => {
    const result = validatePassword('abc')
    expect(result.valid).toBe(false)
    expect(result.error).toBeDefined()
  })

  it('rejects password with 7 characters', () => {
    const result = validatePassword('1234567')
    expect(result.valid).toBe(false)
  })

  it('accepts passwords of exactly 8 characters', () => {
    const result = validatePassword('12345678')
    expect(result.valid).toBe(true)
    expect(result.error).toBeUndefined()
  })

  it('accepts long passwords', () => {
    const result = validatePassword('a'.repeat(128))
    expect(result.valid).toBe(true)
  })

  it('rejects empty password', () => {
    const result = validatePassword('')
    expect(result.valid).toBe(false)
    expect(result.error).toContain('obrigatória')
  })

  it('accepts passwords with special characters', () => {
    const result = validatePassword('P@$$w0rd!')
    expect(result.valid).toBe(true)
  })

  it('accepts passwords with unicode characters', () => {
    const result = validatePassword('senhaçãoé')
    expect(result.valid).toBe(true)
  })

  it('accepts passwords with spaces', () => {
    const result = validatePassword('my pass word')
    expect(result.valid).toBe(true)
  })
})

describe('password confirmation', () => {
  it('rejects mismatched password confirmation', () => {
    const result = validatePasswordConfirmation('password1', 'password2')
    expect(result.valid).toBe(false)
    expect(result.error).toContain('não coincidem')
  })

  it('accepts matching passwords', () => {
    const result = validatePasswordConfirmation('mypassword', 'mypassword')
    expect(result.valid).toBe(true)
  })

  it('rejects when confirmation is empty', () => {
    const result = validatePasswordConfirmation('mypassword', '')
    expect(result.valid).toBe(false)
  })

  it('is case-sensitive', () => {
    const result = validatePasswordConfirmation('Password', 'password')
    expect(result.valid).toBe(false)
  })
})

describe('email validation', () => {
  it('accepts valid email', () => {
    expect(validateEmail('user@example.com').valid).toBe(true)
  })

  it('rejects empty email', () => {
    const result = validateEmail('')
    expect(result.valid).toBe(false)
    expect(result.error).toContain('obrigatório')
  })

  it('rejects email without @', () => {
    expect(validateEmail('userexample.com').valid).toBe(false)
  })

  it('rejects email without domain', () => {
    expect(validateEmail('user@').valid).toBe(false)
  })

  it('rejects email with spaces only', () => {
    expect(validateEmail('   ').valid).toBe(false)
  })

  it('accepts email with subdomain', () => {
    expect(validateEmail('user@mail.example.com').valid).toBe(true)
  })

  it('rejects email without TLD', () => {
    expect(validateEmail('user@localhost').valid).toBe(false)
  })
})
