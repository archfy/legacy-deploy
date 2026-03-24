// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/errors.ts
// ═══════════════════════════════════════════════════════════════════════

import { logSocial } from './observability'

export type SocialError = {
  code: string
  userMessage: string
  opsMessage: string
  retryable: boolean
}

export const SL_INPUT_001_MISSING_WORKSPACE: SocialError = {
  code: 'SL-INPUT-001', userMessage: 'Não foi possível identificar seu workspace. Tente recarregar a página.',
  opsMessage: 'workspace_id missing from request.', retryable: true,
}
export const SL_INPUT_002_INVALID_BODY: SocialError = {
  code: 'SL-INPUT-002', userMessage: 'Os dados enviados estão incompletos. Verifique os campos e tente novamente.',
  opsMessage: 'Request body validation failed.', retryable: false,
}
export const SL_INPUT_003_DUPLICATE_NAME: SocialError = {
  code: 'SL-INPUT-003', userMessage: 'Já existe uma watchlist com esse nome. Escolha outro.',
  opsMessage: 'Watchlist name already exists for workspace.', retryable: false,
}
export const SL_AUTH_002_WORKSPACE_ACCESS: SocialError = {
  code: 'SL-AUTH-002', userMessage: 'Não foi possível verificar seu acesso. Faça login novamente.',
  opsMessage: 'verifyWorkspaceAccess returned error.', retryable: true,
}
export const SL_DATA_001_FETCH_FAILED: SocialError = {
  code: 'SL-DATA-001', userMessage: 'Não foi possível carregar os dados. Tente novamente em alguns instantes.',
  opsMessage: 'Supabase query returned error.', retryable: true,
}
export const SL_DATA_002_SAVE_FAILED: SocialError = {
  code: 'SL-DATA-002', userMessage: 'Não foi possível salvar. Tente novamente.',
  opsMessage: 'Supabase insert/update returned error.', retryable: true,
}
export const SL_DATA_003_NOT_FOUND: SocialError = {
  code: 'SL-DATA-003', userMessage: 'Recurso não encontrado.',
  opsMessage: 'Requested resource not found in database.', retryable: false,
}

export function socialErrorResponse(err: SocialError, status: number, extra?: Record<string, unknown>): Response {
  logSocial(`error:${err.code}`, { level: 'error', message: err.opsMessage, data: extra })
  return Response.json({ error: err.userMessage, code: err.code, retryable: err.retryable }, { status })
}
