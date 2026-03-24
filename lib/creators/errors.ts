// ═══════════════════════════════════════════════════════════════════════
// lib/creators/errors.ts
// Typed error catalog for Creator Intelligence.
// ═══════════════════════════════════════════════════════════════════════

import { NextResponse } from 'next/server'
import { logCreator } from './observability'

export type CreatorError = {
  code: string
  userMessage: string
  opsMessage: string
  retryable: boolean
}

// ── Input errors ──

export const CI_INPUT_001_MISSING_WORKSPACE: CreatorError = {
  code: 'CI-INPUT-001',
  userMessage: 'Não foi possível identificar seu workspace. Tente recarregar a página.',
  opsMessage: 'workspace_id missing from request.',
  retryable: true,
}
export const CI_INPUT_002_INVALID_BODY: CreatorError = {
  code: 'CI-INPUT-002',
  userMessage: 'Os dados enviados estão incompletos. Verifique os campos e tente novamente.',
  opsMessage: 'Request body validation failed.',
  retryable: false,
}
export const CI_INPUT_003_DUPLICATE: CreatorError = {
  code: 'CI-INPUT-003',
  userMessage: 'Já existe um creator com esse handle nesta plataforma.',
  opsMessage: 'Duplicate creator handle for workspace+platform.',
  retryable: false,
}
export const CI_INPUT_004_NOT_FOUND: CreatorError = {
  code: 'CI-INPUT-004',
  userMessage: 'Creator não encontrado.',
  opsMessage: 'Creator id not found or workspace mismatch.',
  retryable: false,
}
export const CI_INPUT_005_BRIEF_NOT_FOUND: CreatorError = {
  code: 'CI-INPUT-005',
  userMessage: 'Brief não encontrado.',
  opsMessage: 'Brief id not found or workspace mismatch.',
  retryable: false,
}

// ── Auth errors ──

export const CI_AUTH_001_WORKSPACE_ACCESS: CreatorError = {
  code: 'CI-AUTH-001',
  userMessage: 'Não foi possível verificar seu acesso. Faça login novamente.',
  opsMessage: 'verifyWorkspaceAccess returned error.',
  retryable: true,
}

// ── Data errors ──

export const CI_DATA_001_FETCH_FAILED: CreatorError = {
  code: 'CI-DATA-001',
  userMessage: 'Não foi possível carregar os dados. Tente novamente em alguns instantes.',
  opsMessage: 'Supabase query returned error.',
  retryable: true,
}
export const CI_DATA_002_SAVE_FAILED: CreatorError = {
  code: 'CI-DATA-002',
  userMessage: 'Não foi possível salvar. Tente novamente.',
  opsMessage: 'Supabase insert/update returned error.',
  retryable: true,
}
export const CI_DATA_003_COMPUTE_FAILED: CreatorError = {
  code: 'CI-DATA-003',
  userMessage: 'Não foi possível calcular o health score. Tente novamente.',
  opsMessage: 'Health score computation failed.',
  retryable: true,
}

// ── Response helper ──

export function creatorErrorResponse(err: CreatorError, status: number, extra?: Record<string, unknown>) {
  logCreator('error', { level: 'error', message: err.opsMessage, data: { code: err.code, ...extra } })
  return NextResponse.json({
    error: err.userMessage,
    code: err.code,
    retryable: err.retryable,
  }, { status })
}
