// ═══════════════════════════════════════════════════════════════════════
// [L04] lib/integrations/status-model.ts
// ═══════════════════════════════════════════════════════════════════════
// ID:       L04
// ORIGEM:   Constituição Interna do Bloco de Integrações — Axiomas INT₆
// DEPENDE:  L01 (types.ts)
// RECEBE:   —
// EXPÕE:    STATUS_METADATA, VALID_TRANSITIONS, isValidStatus,
//           canTransition, getStatusLabel, getStatusSeverity,
//           getValidNextStatuses
// ESTADO:   FINAL
// BINDINGS: status_model_único ✅
// ═══════════════════════════════════════════════════════════════════════

import type { IntegrationStatus } from './types'
import { INTEGRATION_STATUSES } from './types'

// ────────────────────────────────────────────────────────
// §1  STATUS METADATA — label, severity, descrição
// ────────────────────────────────────────────────────────

export type StatusSeverity = 'neutral' | 'info' | 'success' | 'warning' | 'error'

export type StatusMeta = {
  label: string
  severity: StatusSeverity
  description: string
  user_action: string
}

export const STATUS_METADATA: Record<IntegrationStatus, StatusMeta> = {
  not_connected: {
    label: 'Não conectado',
    severity: 'neutral',
    description: 'Integração ainda não foi configurada.',
    user_action: 'Conectar provedor.',
  },
  connected_unconfigured: {
    label: 'Conectado — aguardando configuração',
    severity: 'info',
    description: 'OAuth autorizado, mas falta selecionar conta/propriedade.',
    user_action: 'Selecionar conta ou propriedade.',
  },
  connected_ready: {
    label: 'Conectado — pronto',
    severity: 'success',
    description: 'Integração autorizada e configurada, pronta para sync.',
    user_action: 'Iniciar sincronização.',
  },
  token_expired: {
    label: 'Token expirado',
    severity: 'error',
    description: 'O token de acesso expirou e não foi possível renovar.',
    user_action: 'Reconectar o provedor.',
  },
  sync_in_progress: {
    label: 'Sincronizando',
    severity: 'info',
    description: 'Sincronização em andamento.',
    user_action: 'Aguardar conclusão.',
  },
  sync_ok: {
    label: 'Sincronizado',
    severity: 'success',
    description: 'Última sincronização concluída com sucesso.',
    user_action: 'Nenhuma ação necessária.',
  },
  sync_error_transient: {
    label: 'Erro temporário de sync',
    severity: 'warning',
    description: 'Falha temporária na sincronização (rate limit, timeout, etc).',
    user_action: 'Aguardar retry automático ou tentar manualmente.',
  },
  sync_error_permanent: {
    label: 'Erro permanente de sync',
    severity: 'error',
    description: 'Falha persistente na sincronização (credencial inválida, permissão revogada).',
    user_action: 'Reconectar o provedor.',
  },
  webhook_only: {
    label: 'Apenas webhook',
    severity: 'info',
    description: 'Provedor operando apenas via webhooks, sem sync ativo.',
    user_action: 'Nenhuma ação necessária.',
  },
  disabled: {
    label: 'Desativado',
    severity: 'neutral',
    description: 'Integração desativada pelo usuário.',
    user_action: 'Reativar se desejado.',
  },
}

// ────────────────────────────────────────────────────────
// §2  VALID TRANSITIONS — quais estados podem ir para quais
// ────────────────────────────────────────────────────────

export const VALID_TRANSITIONS: Record<IntegrationStatus, readonly IntegrationStatus[]> = {
  not_connected: ['connected_unconfigured', 'connected_ready'],
  connected_unconfigured: ['connected_ready', 'token_expired', 'not_connected'],
  connected_ready: ['sync_in_progress', 'token_expired', 'disabled', 'not_connected'],
  token_expired: ['connected_ready', 'connected_unconfigured', 'not_connected'],
  sync_in_progress: ['sync_ok', 'sync_error_transient', 'sync_error_permanent', 'token_expired'],
  sync_ok: ['sync_in_progress', 'token_expired', 'webhook_only', 'disabled', 'not_connected'],
  sync_error_transient: ['sync_in_progress', 'sync_ok', 'sync_error_permanent', 'token_expired', 'not_connected'],
  sync_error_permanent: ['connected_ready', 'token_expired', 'not_connected'],
  webhook_only: ['sync_in_progress', 'sync_ok', 'disabled', 'not_connected'],
  disabled: ['connected_ready', 'not_connected'],
}

// ────────────────────────────────────────────────────────
// §3  QUERY / VALIDATION FUNCTIONS
// ────────────────────────────────────────────────────────

export function isValidStatus(value: string): value is IntegrationStatus {
  return (INTEGRATION_STATUSES as readonly string[]).includes(value)
}

export function canTransition(from: IntegrationStatus, to: IntegrationStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to)
}

export function getStatusLabel(status: IntegrationStatus): string {
  return STATUS_METADATA[status].label
}

export function getStatusSeverity(status: IntegrationStatus): StatusSeverity {
  return STATUS_METADATA[status].severity
}

export function getValidNextStatuses(current: IntegrationStatus): readonly IntegrationStatus[] {
  return VALID_TRANSITIONS[current]
}

export function getStatusDescription(status: IntegrationStatus): string {
  return STATUS_METADATA[status].description
}

export function getStatusUserAction(status: IntegrationStatus): string {
  return STATUS_METADATA[status].user_action
}

// ────────────────────────────────────────────────────────
// §4  RUNTIME HELPERS — usados por cron, sync routes, UI
// ────────────────────────────────────────────────────────

/**
 * Statuses que indicam integração ativa e elegível para sync.
 * Substitui `.eq('status', 'active')` em todo o runtime.
 */
export const SYNCABLE_STATUSES: readonly IntegrationStatus[] = [
  'connected_ready',
  'sync_ok',
  'sync_error_transient',
  'webhook_only',
] as const

/**
 * Retorna true se o status indica integração operacional (conectada e funcionando).
 * Substitui `status === 'active'` em todo o runtime.
 */
export function isActiveIntegration(status: string | null | undefined): boolean {
  if (!status) return false
  return (SYNCABLE_STATUSES as readonly string[]).includes(status)
}

/**
 * Retorna true se a integração está conectada (pode ou não estar pronta para sync).
 */
export function isConnectedIntegration(status: string | null | undefined): boolean {
  if (!status) return false
  const connectedStatuses: IntegrationStatus[] = [
    'connected_unconfigured',
    'connected_ready',
    'sync_in_progress',
    'sync_ok',
    'sync_error_transient',
    'sync_error_permanent',
    'webhook_only',
  ]
  return (connectedStatuses as string[]).includes(status)
}
