// ═══════════════════════════════════════════════════════════════════════
// lib/performance/errors.ts
// Typed error catalog for Performance Intelligence.
// ═══════════════════════════════════════════════════════════════════════

import { NextResponse } from 'next/server'
import { logPerformance } from './observability'

export type PerfError = {
  code: string
  userMessage: string
  opsMessage: string
  retryable: boolean
}

// ── Input errors ──

export const PERF_INPUT_002_INVALID_BODY: PerfError = {
  code: 'PERF-INPUT-002',
  userMessage: 'Os dados enviados estão incompletos. Verifique os campos e tente novamente.',
  opsMessage: 'Request body validation failed.',
  retryable: false,
}
export const PERF_INPUT_003_INVALID_PERIOD: PerfError = {
  code: 'PERF-INPUT-003',
  userMessage: 'Período inválido. Selecione um período válido.',
  opsMessage: 'Invalid period or date range in request.',
  retryable: false,
}
export const PERF_INPUT_004_MISSING_DATES: PerfError = {
  code: 'PERF-INPUT-004',
  userMessage: 'As datas de início e fim são obrigatórias para o período customizado.',
  opsMessage: 'Custom period requires date_from and date_to.',
  retryable: false,
}

// ── Auth errors ──

export const PERF_AUTH_001_UNAUTHORIZED: PerfError = {
  code: 'PERF-AUTH-001',
  userMessage: 'Sessão expirada. Faça login novamente.',
  opsMessage: 'verifyWorkspaceAccess failed — no valid session.',
  retryable: true,
}
export const PERF_AUTH_002_FORBIDDEN: PerfError = {
  code: 'PERF-AUTH-002',
  userMessage: 'Você não tem permissão para acessar os dados de performance.',
  opsMessage: 'checkPermission(midia_analytics.performance) denied.',
  retryable: false,
}

// ── Data errors ──

export const PERF_DATA_001_FETCH_FAILED: PerfError = {
  code: 'PERF-DATA-001',
  userMessage: 'Não foi possível carregar as métricas. Tente novamente em alguns instantes.',
  opsMessage: 'fetchPerformanceMetrics RPC call failed.',
  retryable: true,
}
export const PERF_DATA_002_REPORT_FAILED: PerfError = {
  code: 'PERF-DATA-002',
  userMessage: 'Erro ao gerar relatório. Tente novamente.',
  opsMessage: 'Anthropic API call for report generation failed.',
  retryable: true,
}
export const PERF_DATA_004_REPORT_PROVIDER: PerfError = {
  code: 'PERF-DATA-004',
  userMessage: 'O serviço de relatório IA está temporariamente indisponível.',
  opsMessage: 'Anthropic API unavailable or timed out.',
  retryable: true,
}
export const PERF_DATA_005_REPORT_INPUT: PerfError = {
  code: 'PERF-DATA-005',
  userMessage: 'Dados insuficientes para gerar o relatório.',
  opsMessage: 'Report input validation failed — missing totals or campaigns.',
  retryable: false,
}
export const PERF_DATA_006_RPC_FAILED: PerfError = {
  code: 'PERF-DATA-006',
  userMessage: 'Não foi possível carregar os dados do servidor.',
  opsMessage: 'Supabase RPC call failed.',
  retryable: true,
}
export const PERF_DATA_007_GOALS_SAVE_FAILED: PerfError = {
  code: 'PERF-DATA-007',
  userMessage: 'Não foi possível salvar as metas. Tente novamente.',
  opsMessage: 'Goals upsert to workspace_performance_goals failed.',
  retryable: true,
}

// ── Block3 Error Envelope ──

export type Block3ErrorEnvelope = {
  ok: false
  domain: 'performance' | 'influencers'
  code: string
  reason_code: string
  message: string
  dependency?: string
  retryable: boolean
  degraded: boolean
}

export function perfEnvelope(err: PerfError, reasonCode: string, opts?: { dependency?: string; degraded?: boolean }): Block3ErrorEnvelope {
  return {
    ok: false,
    domain: 'performance',
    code: err.code,
    reason_code: reasonCode,
    message: err.userMessage,
    dependency: opts?.dependency,
    retryable: err.retryable,
    degraded: opts?.degraded ?? false,
  }
}

// ── Response helpers ──

export function perfErrorResponse(err: PerfError, status: number, extra?: Record<string, unknown>) {
  logPerformance('perf_error', { data: { code: err.code, opsMessage: err.opsMessage, ...extra }, level: 'error' } as never)
  return NextResponse.json({ error: err.userMessage, code: err.code, retryable: err.retryable }, { status })
}

export function perfEnvelopeResponse(err: PerfError, status: number, reasonCode: string, opts?: { dependency?: string; degraded?: boolean }) {
  const envelope = perfEnvelope(err, reasonCode, opts)
  logPerformance('perf_error', { data: { ...envelope }, level: 'error' } as never)
  return NextResponse.json(envelope, { status })
}
