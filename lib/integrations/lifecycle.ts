// ═══════════════════════════════════════════════════════════════════════
// [L05] lib/integrations/lifecycle.ts
// ═══════════════════════════════════════════════════════════════════════
// ID:       L05
// ORIGEM:   Constituição Interna do Bloco de Integrações — Axiomas INT₇
// DEPENDE:  L01 (types.ts), L02 (provider-registry.ts)
// RECEBE:   —
// EXPÕE:    LIFECYCLE_TRANSITIONS, LIFECYCLE_PHASE_METADATA,
//           getLifecycleTransitions, getPhaseDescription,
//           getCleanupPolicy, getCleanupRulesForDisconnect,
//           getReconnectInfo
// ESTADO:   FINAL
// BINDINGS: lifecycle_canônico ✅, cleanup_policy ✅
// ═══════════════════════════════════════════════════════════════════════

import type {
  ProviderId,
  LifecyclePhase,
  LifecycleTransition,
  IntegrationStatus,
  CleanupPolicy,
  CleanupRule,
} from './types'
import { LIFECYCLE_PHASES } from './types'
import { PROVIDER_REGISTRY } from './provider-registry'

// ────────────────────────────────────────────────────────
// §1  LIFECYCLE PHASE METADATA
// ────────────────────────────────────────────────────────

export type PhaseMeta = {
  phase: LifecyclePhase
  order: number
  description: string
  what_happens: string
  status_before: IntegrationStatus
  status_after: IntegrationStatus
}

export const LIFECYCLE_PHASE_METADATA: Record<LifecyclePhase, PhaseMeta> = {
  connect: {
    phase: 'connect',
    order: 1,
    description: 'Usuário inicia conexão com o provedor.',
    what_happens: 'Cria registro em workspace_integrations. Para OAuth, redireciona ao provedor. Para token/api_key, salva credencial diretamente.',
    status_before: 'not_connected',
    status_after: 'connected_unconfigured',
  },
  callback_authorize: {
    phase: 'callback_authorize',
    order: 2,
    description: 'Provedor retorna com código de autorização OAuth.',
    what_happens: 'Troca code por access_token + refresh_token. Salva tokens em workspace_integrations. Para provedores sem OAuth, esta fase é skip.',
    status_before: 'connected_unconfigured',
    status_after: 'connected_unconfigured',
  },
  configure: {
    phase: 'configure',
    order: 3,
    description: 'Usuário seleciona conta, propriedade ou configuração específica.',
    what_happens: 'Salva account_id, property_id, metadata de configuração. Para provedores sem seleção de conta (shopify, yampi), esta fase é skip.',
    status_before: 'connected_unconfigured',
    status_after: 'connected_ready',
  },
  ready: {
    phase: 'ready',
    order: 4,
    description: 'Integração autorizada e configurada, pronta para operar.',
    what_happens: 'Nenhuma operação — estado transitório confirmando que connect + configure completaram.',
    status_before: 'connected_ready',
    status_after: 'connected_ready',
  },
  sync: {
    phase: 'sync',
    order: 5,
    description: 'Sincronização de dados (pull ou push).',
    what_happens: 'Busca dados da API do provedor e grava nas data_tables correspondentes. Pode ser disparado manualmente, via cron, ou via webhook.',
    status_before: 'connected_ready',
    status_after: 'sync_ok',
  },
  diagnose: {
    phase: 'diagnose',
    order: 6,
    description: 'Verificação de saúde do provedor.',
    what_happens: 'Valida token, testa endpoint, verifica permissões. Atualiza status conforme resultado.',
    status_before: 'sync_ok',
    status_after: 'sync_ok',
  },
  backfill: {
    phase: 'backfill',
    order: 7,
    description: 'Importação retroativa de dados históricos.',
    what_happens: 'Busca dados de períodos anteriores ao connect. Disponível apenas para provedores com capacidade backfill.',
    status_before: 'sync_ok',
    status_after: 'sync_ok',
  },
  disconnect: {
    phase: 'disconnect',
    order: 8,
    description: 'Usuário desconecta o provedor.',
    what_happens: 'Executa cleanup_policy: apaga, preserva, invalida ou mantém como histórico conforme regras do provedor.',
    status_before: 'sync_ok',
    status_after: 'not_connected',
  },
  reconnect: {
    phase: 'reconnect',
    order: 9,
    description: 'Usuário reconecta um provedor previamente desconectado.',
    what_happens: 'Inicia novo ciclo de connect. Dados históricos preservados permanecem. Requer nova autorização se o provedor usa OAuth.',
    status_before: 'not_connected',
    status_after: 'connected_unconfigured',
  },
}

// ────────────────────────────────────────────────────────
// §2  LIFECYCLE TRANSITIONS — 9 transições canônicas
// ────────────────────────────────────────────────────────

export const LIFECYCLE_TRANSITIONS: readonly LifecycleTransition[] = [
  {
    from: 'connect',
    to: 'callback_authorize',
    trigger: 'OAuth redirect complete OR token saved',
    status_after: 'connected_unconfigured',
  },
  {
    from: 'callback_authorize',
    to: 'configure',
    trigger: 'Tokens exchanged, awaiting account/property selection',
    status_after: 'connected_unconfigured',
  },
  {
    from: 'configure',
    to: 'ready',
    trigger: 'Account/property selected and saved',
    status_after: 'connected_ready',
  },
  {
    from: 'ready',
    to: 'sync',
    trigger: 'User or cron triggers sync',
    status_after: 'sync_in_progress',
  },
  {
    from: 'sync',
    to: 'diagnose',
    trigger: 'Sync completed, health check available',
    status_after: 'sync_ok',
  },
  {
    from: 'diagnose',
    to: 'backfill',
    trigger: 'User requests historical data import',
    status_after: 'sync_ok',
  },
  {
    from: 'backfill',
    to: 'disconnect',
    trigger: 'User disconnects provider',
    status_after: 'not_connected',
  },
  {
    from: 'disconnect',
    to: 'reconnect',
    trigger: 'User reconnects previously disconnected provider',
    status_after: 'connected_unconfigured',
  },
  {
    from: 'reconnect',
    to: 'connect',
    trigger: 'Reconnect initiates new connect cycle',
    status_after: 'connected_unconfigured',
  },
]

// ────────────────────────────────────────────────────────
// §3  QUERY FUNCTIONS — lifecycle
// ────────────────────────────────────────────────────────

export function getLifecycleTransitions(): readonly LifecycleTransition[] {
  return LIFECYCLE_TRANSITIONS
}

export function getPhaseDescription(phase: LifecyclePhase): string {
  return LIFECYCLE_PHASE_METADATA[phase].description
}

export function getPhaseOrder(phase: LifecyclePhase): number {
  return LIFECYCLE_PHASE_METADATA[phase].order
}

export function getAllPhasesOrdered(): LifecyclePhase[] {
  return [...LIFECYCLE_PHASES].sort(
    (a, b) => LIFECYCLE_PHASE_METADATA[a].order - LIFECYCLE_PHASE_METADATA[b].order,
  )
}

// ────────────────────────────────────────────────────────
// §4  QUERY FUNCTIONS — cleanup policy
// ────────────────────────────────────────────────────────

export function getCleanupPolicy(providerId: ProviderId): CleanupPolicy {
  return PROVIDER_REGISTRY[providerId].cleanup_policy
}

export function getCleanupRulesForDisconnect(providerId: ProviderId): CleanupRule[] {
  return PROVIDER_REGISTRY[providerId].cleanup_policy.on_disconnect
}

export function getReconnectInfo(providerId: ProviderId): CleanupPolicy['on_reconnect'] {
  return PROVIDER_REGISTRY[providerId].cleanup_policy.on_reconnect
}

export function getDeletedOnDisconnect(providerId: ProviderId): string[] {
  return PROVIDER_REGISTRY[providerId].cleanup_policy.on_disconnect
    .filter((r) => r.action === 'delete')
    .map((r) => r.target)
}

export function getPreservedOnDisconnect(providerId: ProviderId): string[] {
  return PROVIDER_REGISTRY[providerId].cleanup_policy.on_disconnect
    .filter((r) => r.action === 'preserve' || r.action === 'keep_as_history')
    .map((r) => r.target)
}

export function getInvalidatedOnDisconnect(providerId: ProviderId): string[] {
  return PROVIDER_REGISTRY[providerId].cleanup_policy.on_disconnect
    .filter((r) => r.action === 'invalidate')
    .map((r) => r.target)
}
