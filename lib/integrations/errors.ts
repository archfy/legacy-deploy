// ═══════════════════════════════════════════════════════════════════════
// lib/integrations/errors.ts
// ═══════════════════════════════════════════════════════════════════════
// Structured error taxonomy for integration operations.
//
// Error code format: INT-{CATEGORY}-{NUMBER}
//   INT-CONFIG-*    → infrastructure misconfiguration (team/infra resolves)
//   INT-PROVIDER-*  → external API failure (retry or provider issue)
//   INT-AUTH-*      → token invalid/expired (user reconnects)
//   INT-CRYPTO-*    → encryption/decryption failure (infra resolves)
//   INT-DEDUP-*     → webhook dedup failure (infra resolves)
//
// Each error carries:
//   - code:        machine-readable (e.g. "INT-CONFIG-001")
//   - userMessage: safe for end-user display (no secrets, no stack traces)
//   - opsMessage:  detailed for logs/Sentry (may include internal context)
//   - retryable:   whether the user should try again
//   - severity:    'critical' | 'error' | 'warning'
// ═══════════════════════════════════════════════════════════════════════

import { NextResponse } from 'next/server'
import { logIntegration } from '@/lib/integrations/observability'

export type ErrorSeverity = 'critical' | 'error' | 'warning'

export type IntegrationError = {
  code: string
  userMessage: string
  opsMessage: string
  retryable: boolean
  severity: ErrorSeverity
}

// ── CONFIG errors: infrastructure misconfiguration ──

export const INT_CONFIG_001_ENCRYPTION_KEY: IntegrationError = {
  code: 'INT-CONFIG-001',
  userMessage: 'Não foi possível concluir a conexão. Erro interno de configuração. Entre em contato com o suporte informando o código INT-CONFIG-001.',
  opsMessage: 'TOKEN_ENCRYPTION_KEY not set or too short in production. Cannot encrypt OAuth tokens.',
  retryable: false,
  severity: 'critical',
}

export const INT_CONFIG_002_YAMPI_CREDENTIALS: IntegrationError = {
  code: 'INT-CONFIG-002',
  userMessage: 'Não foi possível conectar a Yampi. Erro interno de configuração. Código: INT-CONFIG-002.',
  opsMessage: 'YAMPI_TOKEN or YAMPI_SECRET_KEY not set in environment.',
  retryable: false,
  severity: 'critical',
}

export const INT_CONFIG_003_OAUTH_CREDENTIALS: IntegrationError = {
  code: 'INT-CONFIG-003',
  userMessage: 'Não foi possível iniciar a autenticação. Erro interno de configuração. Código: INT-CONFIG-003.',
  opsMessage: 'OAuth client ID or client secret not set for provider.',
  retryable: false,
  severity: 'critical',
}

// ── PROVIDER errors: external API failure ──

export const INT_PROVIDER_001_TOKEN_EXCHANGE: IntegrationError = {
  code: 'INT-PROVIDER-001',
  userMessage: 'A plataforma não retornou um token válido. Tente conectar novamente.',
  opsMessage: 'OAuth token exchange failed. Provider returned error or empty token.',
  retryable: true,
  severity: 'error',
}

export const INT_PROVIDER_002_API_ERROR: IntegrationError = {
  code: 'INT-PROVIDER-002',
  userMessage: 'Erro ao comunicar com a plataforma. Tente novamente em alguns minutos.',
  opsMessage: 'Provider API returned non-OK status during sync or data fetch.',
  retryable: true,
  severity: 'error',
}

export const INT_PROVIDER_003_REFRESH_FAILED: IntegrationError = {
  code: 'INT-PROVIDER-003',
  userMessage: 'Sessão expirada. Reconecte a plataforma nas integrações.',
  opsMessage: 'OAuth token refresh failed. Provider rejected refresh_token.',
  retryable: false,
  severity: 'error',
}

// ── AUTH errors: token invalid/expired ──

export const INT_AUTH_001_TOKEN_EXPIRED: IntegrationError = {
  code: 'INT-AUTH-001',
  userMessage: 'Sua conexão expirou. Reconecte a plataforma.',
  opsMessage: 'Access token expired and refresh failed or is not available.',
  retryable: false,
  severity: 'error',
}

export const INT_AUTH_002_INVALID_SIGNATURE: IntegrationError = {
  code: 'INT-AUTH-002',
  userMessage: 'Requisição rejeitada por assinatura inválida.',
  opsMessage: 'Webhook HMAC signature validation failed.',
  retryable: false,
  severity: 'warning',
}

// ── CRYPTO errors: encryption/decryption failure ──

export const INT_CRYPTO_001_DECRYPT_FAILED: IntegrationError = {
  code: 'INT-CRYPTO-001',
  userMessage: 'Erro interno ao acessar credenciais. Código: INT-CRYPTO-001. Entre em contato com o suporte.',
  opsMessage: 'Token decryption failed. Key may have been rotated or token is corrupted.',
  retryable: false,
  severity: 'critical',
}

export const INT_CRYPTO_002_ENCRYPT_FAILED: IntegrationError = {
  code: 'INT-CRYPTO-002',
  userMessage: 'Não foi possível salvar a conexão de forma segura. Código: INT-CRYPTO-002.',
  opsMessage: 'Token encryption failed unexpectedly.',
  retryable: false,
  severity: 'critical',
}

// ── DEDUP errors: webhook dedup failure ──

export const INT_DEDUP_001_CLAIM_FAILED: IntegrationError = {
  code: 'INT-DEDUP-001',
  userMessage: 'Webhook processado.',
  opsMessage: 'webhook_events INSERT failed for non-duplicate reason (not unique constraint).',
  retryable: true,
  severity: 'warning',
}

// ── Helper: create a structured error response for API routes ──

export function integrationErrorResponse(
  err: IntegrationError,
  status: number,
  extra?: Record<string, unknown>,
): NextResponse {
  logIntegration('integration_error', { level: 'error', provider: extra?.provider as string, code: err.code, message: err.opsMessage, data: extra })
  return NextResponse.json({ error: err.userMessage, code: err.code, retryable: err.retryable }, { status })
}

/**
 * Build a redirect URL with structured error code for OAuth callbacks.
 * The UI reads `error` and `error_code` from query params.
 */
export function integrationErrorRedirect(
  origin: string,
  redirectPath: string,
  err: IntegrationError,
  extra?: Record<string, unknown>,
): string {
  logIntegration('integration_error_redirect', { level: 'error', code: err.code, message: err.opsMessage, data: extra })
  const params = new URLSearchParams({
    error: err.code,
    error_message: err.userMessage,
  })
  return `${origin}${redirectPath}?${params.toString()}`
}
