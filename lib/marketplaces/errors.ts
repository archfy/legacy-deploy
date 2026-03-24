// ═══════════════════════════════════════════════════════════════════════
// lib/marketplaces/errors.ts
// ═══════════════════════════════════════════════════════════════════════
// Structured error taxonomy for marketplace operations.
//
// Error code format: MK-{CATEGORY}-{NUMBER}
//   MK-INPUT-*     → invalid request data (user corrects)
//   MK-AUTH-*      → permission/access denied (user or admin resolves)
//   MK-DATA-*      → database operation failed (retry or infra resolves)
//   MK-CONFIG-*    → invalid configuration (user corrects)
//   MK-SYNC-*      → sync operation failed (retry or check integration)
//
// Each error carries:
//   - code:        machine-readable (e.g. "MK-INPUT-001")
//   - userMessage: safe, friendly PT-BR message for end-user display
//   - opsMessage:  detailed for logs/Sentry
//   - retryable:   whether the user should try again
// ═══════════════════════════════════════════════════════════════════════

import { logMarketplace } from './observability'

export type MarketplaceError = {
  code: string
  userMessage: string
  opsMessage: string
  retryable: boolean
}

// ── INPUT errors: invalid request data ──

export const MK_INPUT_001_MISSING_WORKSPACE: MarketplaceError = {
  code: 'MK-INPUT-001',
  userMessage: 'Não foi possível identificar seu workspace. Tente recarregar a página.',
  opsMessage: 'workspace_id query parameter missing from request.',
  retryable: true,
}

export const MK_INPUT_002_INVALID_BODY: MarketplaceError = {
  code: 'MK-INPUT-002',
  userMessage: 'Os dados enviados estão incompletos ou inválidos. Verifique os campos e tente novamente.',
  opsMessage: 'Request body failed Zod validation.',
  retryable: false,
}

export const MK_INPUT_003_MISSING_DATES: MarketplaceError = {
  code: 'MK-INPUT-003',
  userMessage: 'Selecione um período para visualizar os dados.',
  opsMessage: 'date_from and/or date_to query parameters missing.',
  retryable: false,
}

export const MK_INPUT_004_INVALID_DATE_FORMAT: MarketplaceError = {
  code: 'MK-INPUT-004',
  userMessage: 'O formato da data está incorreto. Use o formato AAAA-MM-DD.',
  opsMessage: 'date_from or date_to does not match YYYY-MM-DD pattern.',
  retryable: false,
}

// ── AUTH errors: permission/access denied ──

export const MK_AUTH_001_PERMISSION_DENIED: MarketplaceError = {
  code: 'MK-AUTH-001',
  userMessage: 'Você não tem permissão para acessar os marketplaces. Solicite acesso ao administrador do workspace.',
  opsMessage: 'checkPermission(auth, "marketplaces") returned false.',
  retryable: false,
}

export const MK_AUTH_002_WORKSPACE_ACCESS: MarketplaceError = {
  code: 'MK-AUTH-002',
  userMessage: 'Não foi possível verificar seu acesso. Faça login novamente.',
  opsMessage: 'verifyWorkspaceAccess returned error.',
  retryable: true,
}

// ── DATA errors: database operation failed ──

export const MK_DATA_001_FETCH_FAILED: MarketplaceError = {
  code: 'MK-DATA-001',
  userMessage: 'Não foi possível carregar os dados. Tente novamente em alguns instantes.',
  opsMessage: 'Supabase query returned error during data fetch.',
  retryable: true,
}

export const MK_DATA_002_SAVE_FAILED: MarketplaceError = {
  code: 'MK-DATA-002',
  userMessage: 'Não foi possível salvar os dados. Tente novamente.',
  opsMessage: 'Supabase upsert/update returned error.',
  retryable: true,
}

export const MK_DATA_003_METRICS_RPC_FAILED: MarketplaceError = {
  code: 'MK-DATA-003',
  userMessage: 'Erro ao calcular métricas de vendas. Tente novamente em alguns instantes.',
  opsMessage: 'Supabase RPC (get_ml_metrics or get_ml_top_products) returned error.',
  retryable: true,
}

// ── CONFIG errors: invalid configuration ──

export const MK_CONFIG_001_INVALID_MARKETPLACE: MarketplaceError = {
  code: 'MK-CONFIG-001',
  userMessage: 'Um ou mais marketplaces informados não são válidos. Verifique a configuração.',
  opsMessage: 'Config keys contain marketplace IDs not in MARKETPLACE_IDS.',
  retryable: false,
}

export const MK_CONFIG_002_NO_TAX_CAPABILITY: MarketplaceError = {
  code: 'MK-CONFIG-002',
  userMessage: 'Um ou mais marketplaces não suportam configuração de taxas.',
  opsMessage: 'Config keys contain marketplace without tax_config capability.',
  retryable: false,
}

export const MK_CONFIG_003_UPDATE_FAILED: MarketplaceError = {
  code: 'MK-CONFIG-003',
  userMessage: 'Não foi possível salvar a configuração de taxas. Tente novamente.',
  opsMessage: 'Supabase update on workspaces.marketplace_tax_config failed.',
  retryable: true,
}

// ── SYNC errors: sync operation failed ──

export const MK_SYNC_001_ORDERS_FAILED: MarketplaceError = {
  code: 'MK-SYNC-001',
  userMessage: 'Erro ao sincronizar pedidos. Verifique se a integração está ativa e tente novamente.',
  opsMessage: 'Orders sync RPC failed.',
  retryable: true,
}

export const MK_SYNC_002_INVENTORY_FAILED: MarketplaceError = {
  code: 'MK-SYNC-002',
  userMessage: 'Erro ao sincronizar estoque. Verifique se a integração está ativa e tente novamente.',
  opsMessage: 'Inventory fetch failed.',
  retryable: true,
}

// ── Helper: create structured error response ──

export function marketplaceErrorResponse(
  err: MarketplaceError,
  status: number,
  extra?: Record<string, unknown>,
): Response {
  logMarketplace(`error:${err.code}`, {
    level: 'error',
    message: err.opsMessage,
    data: extra,
  })

  return Response.json(
    { error: err.userMessage, code: err.code, retryable: err.retryable },
    { status },
  )
}
