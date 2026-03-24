// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/contracts/dto.ts
// DTOs for creation/edition/listing of social listening entities.
// Transplanted from: packages/contracts/src/dto/index.ts
// ═══════════════════════════════════════════════════════════════════════

export interface CreateWatchlistDTO {
  workspace_id: string
  name: string
  description?: string
}

export interface UpdateWatchlistDTO {
  name?: string
  description?: string
  status?: 'active' | 'paused' | 'archived'
}

export interface AddKeywordDTO {
  keyword: string
  match_mode?: 'contains' | 'exact' | 'regex'
}

export interface AddWatchCreatorDTO {
  handle: string
  platform?: string
  display_name?: string
  external_creator_id?: string
}

export interface ListMentionsDTO {
  workspace_id: string
  limit?: number
  offset?: number
  mention_type?: string
  sentiment?: string
  status?: string
  watchlist_id?: string
  platform?: string
  date_from?: string
  date_to?: string
}

export interface MentionStatsDTO {
  workspace_id: string
  period?: '7d' | '30d' | '3m' | 'custom'
  date_from?: string
  date_to?: string
}

export interface CreateAlertRuleDTO {
  workspace_id: string
  watchlist_id?: string
  name: string
  code: string
  rule_type: string
  severity?: string
  config_json?: Record<string, unknown>
}

export interface UpdateAlertDTO {
  status: 'read' | 'dismissed'
}
