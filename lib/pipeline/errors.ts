// ═══════════════════════════════════════════════════════════════════════
// lib/pipeline/errors.ts
// ═══════════════════════════════════════════════════════════════════════

import { NextResponse } from 'next/server'
import { logPipeline } from './observability'

export type PipelineError = { code: string; userMessage: string; opsMessage: string; retryable: boolean }

export const PL_INPUT_001_MISSING_WS: PipelineError = { code: 'PL-INPUT-001', userMessage: 'Workspace não identificado.', opsMessage: 'workspace_id missing.', retryable: true }
export const PL_INPUT_003_NOT_FOUND: PipelineError = { code: 'PL-INPUT-003', userMessage: 'Recurso não encontrado.', opsMessage: 'Resource not found.', retryable: false }
export const PL_INPUT_004_INVALID_TRANSITION: PipelineError = { code: 'PL-INPUT-004', userMessage: 'Transição de estágio inválida.', opsMessage: 'Invalid stage transition.', retryable: false }
export const PL_AUTH_001: PipelineError = { code: 'PL-AUTH-001', userMessage: 'Acesso não verificado.', opsMessage: 'verifyWorkspaceAccess failed.', retryable: true }
export const PL_DATA_001: PipelineError = { code: 'PL-DATA-001', userMessage: 'Erro ao carregar dados.', opsMessage: 'DB query failed.', retryable: true }
export const PL_DATA_002: PipelineError = { code: 'PL-DATA-002', userMessage: 'Erro ao salvar.', opsMessage: 'DB write failed.', retryable: true }

export function pipelineErrorResponse(err: PipelineError, status: number, extra?: Record<string, unknown>) {
  logPipeline('error', { level: 'error', message: err.opsMessage, data: { code: err.code, ...extra } })
  return NextResponse.json({ error: err.userMessage, code: err.code, retryable: err.retryable }, { status })
}
