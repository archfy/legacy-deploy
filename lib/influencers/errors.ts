// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/errors.ts
// Typed error catalog for Influencers Ops.
// ═══════════════════════════════════════════════════════════════════════

import { NextResponse } from 'next/server'
import { logInfluencer } from './observability'

export type InfError = {
  code: string
  userMessage: string
  opsMessage: string
  retryable: boolean
}

// ── Input errors ──

export const INF_INPUT_002_INVALID_BODY: InfError = {
  code: 'INF-INPUT-002',
  userMessage: 'Os dados enviados estão incompletos. Verifique os campos e tente novamente.',
  opsMessage: 'Request body validation failed.',
  retryable: false,
}
export const INF_INPUT_003_MISSING_COUPON: InfError = {
  code: 'INF-INPUT-003',
  userMessage: 'O código do cupom é obrigatório.',
  opsMessage: 'coupon_code missing from request.',
  retryable: false,
}
export const INF_INPUT_004_INVALID_INFLUENCER_ID: InfError = {
  code: 'INF-INPUT-004',
  userMessage: 'Influenciadora não encontrada.',
  opsMessage: 'influencer_id invalid or not found.',
  retryable: false,
}
export const INF_INPUT_005_MISSING_DATES: InfError = {
  code: 'INF-INPUT-005',
  userMessage: 'As datas são obrigatórias para este período.',
  opsMessage: 'date_from/date_to missing from request.',
  retryable: false,
}

// ── Auth errors ──

export const INF_AUTH_001_UNAUTHORIZED: InfError = {
  code: 'INF-AUTH-001',
  userMessage: 'Sessão expirada. Faça login novamente.',
  opsMessage: 'verifyWorkspaceAccess failed — no valid session.',
  retryable: true,
}
export const INF_AUTH_002_FORBIDDEN: InfError = {
  code: 'INF-AUTH-002',
  userMessage: 'Você não tem permissão para acessar os dados de influenciadoras.',
  opsMessage: 'checkPermission(midia_analytics.influencers) denied.',
  retryable: false,
}
export const INF_AUTH_003_WRITE_DENIED: InfError = {
  code: 'INF-AUTH-003',
  userMessage: 'Você não tem permissão para editar dados de influenciadoras.',
  opsMessage: 'canWrite check failed for mutation route.',
  retryable: false,
}

// ── Data errors ──

export const INF_DATA_001_PERFORMANCE_FAILED: InfError = {
  code: 'INF-DATA-001',
  userMessage: 'Não foi possível calcular a performance. Tente novamente.',
  opsMessage: 'computeAllPerformance failed.',
  retryable: true,
}
export const INF_DATA_002_ORDERS_FAILED: InfError = {
  code: 'INF-DATA-002',
  userMessage: 'Não foi possível carregar os pedidos. Tente novamente.',
  opsMessage: 'fetchOrdersByCoupon failed.',
  retryable: true,
}
export const INF_DATA_003_COUPON_CREATE_FAILED: InfError = {
  code: 'INF-DATA-003',
  userMessage: 'Não foi possível criar o cupom na Yampi. Tente novamente.',
  opsMessage: 'createYampiCoupon failed.',
  retryable: true,
}
export const INF_DATA_004_GA4_FAILED: InfError = {
  code: 'INF-DATA-004',
  userMessage: 'Não foi possível buscar dados do GA4.',
  opsMessage: 'fetchGa4Attribution failed.',
  retryable: true,
}
export const INF_DATA_005_RENEWAL_FAILED: InfError = {
  code: 'INF-DATA-005',
  userMessage: 'Não foi possível processar a renovação.',
  opsMessage: 'createRenewal/updateRenewal failed.',
  retryable: true,
}
export const INF_DATA_006_GA4_NOT_CONFIGURED: InfError = {
  code: 'INF-DATA-006',
  userMessage: 'GA4 não está configurado neste workspace.',
  opsMessage: 'GA4 property or integration not found.',
  retryable: false,
}
export const INF_DATA_007_GA4_PERMISSION: InfError = {
  code: 'INF-DATA-007',
  userMessage: 'Sem permissão para acessar o GA4.',
  opsMessage: 'GA4 access token missing or expired.',
  retryable: true,
}
export const INF_DATA_008_GA4_PROVIDER: InfError = {
  code: 'INF-DATA-008',
  userMessage: 'O GA4 está temporariamente indisponível.',
  opsMessage: 'GA4 API call failed.',
  retryable: true,
}
export const INF_DATA_009_YAMPI_NOT_CONFIGURED: InfError = {
  code: 'INF-DATA-009',
  userMessage: 'Yampi não está conectada neste workspace.',
  opsMessage: 'Yampi integration not found.',
  retryable: false,
}
export const INF_DATA_010_YAMPI_ALIAS: InfError = {
  code: 'INF-DATA-010',
  userMessage: 'Não foi possível resolver o alias da loja Yampi.',
  opsMessage: 'resolveYampiAlias returned null.',
  retryable: true,
}
export const INF_DATA_011_YAMPI_NETWORK: InfError = {
  code: 'INF-DATA-011',
  userMessage: 'Erro de conexão com a Yampi.',
  opsMessage: 'Yampi API network error.',
  retryable: true,
}

export const INF_DATA_012_CREATE_FAILED: InfError = {
  code: 'INF-DATA-012',
  userMessage: 'Não foi possível cadastrar o influenciador. Tente novamente.',
  opsMessage: 'Influencer insert to workspace_influencers failed.',
  retryable: true,
}

export const INF_DATA_013_UPDATE_FAILED: InfError = {
  code: 'INF-DATA-013',
  userMessage: 'Não foi possível atualizar o influenciador. Tente novamente.',
  opsMessage: 'Influencer update failed.',
  retryable: true,
}

export const INF_DATA_014_DELETE_FAILED: InfError = {
  code: 'INF-DATA-014',
  userMessage: 'Não foi possível remover o influenciador.',
  opsMessage: 'Influencer delete failed.',
  retryable: false,
}

export const INF_DATA_015_SEQUENCE_REPLACE_FAILED: InfError = {
  code: 'INF-DATA-015',
  userMessage: 'Não foi possível salvar a sequência. Tente novamente.',
  opsMessage: 'Sequence bulk replace failed.',
  retryable: true,
}

export const INF_DATA_016_SEQUENCE_UPDATE_FAILED: InfError = {
  code: 'INF-DATA-016',
  userMessage: 'Não foi possível atualizar a sequência. Tente novamente.',
  opsMessage: 'Sequence patch failed.',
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

export function infEnvelope(err: InfError, reasonCode: string, opts?: { dependency?: string; degraded?: boolean }): Block3ErrorEnvelope {
  return {
    ok: false, domain: 'influencers', code: err.code, reason_code: reasonCode,
    message: err.userMessage, dependency: opts?.dependency,
    retryable: err.retryable, degraded: opts?.degraded ?? false,
  }
}

// ── Response helpers ──

export function infErrorResponse(err: InfError, status: number, extra?: Record<string, unknown>) {
  logInfluencer('inf_error', { data: { code: err.code, opsMessage: err.opsMessage, ...extra }, level: 'error' } as never)
  return NextResponse.json({ error: err.userMessage, code: err.code, retryable: err.retryable }, { status })
}

export function infEnvelopeResponse(err: InfError, status: number, reasonCode: string, opts?: { dependency?: string; degraded?: boolean }) {
  const envelope = infEnvelope(err, reasonCode, opts)
  logInfluencer('inf_error', { data: { ...envelope }, level: 'error' } as never)
  return NextResponse.json(envelope, { status })
}
