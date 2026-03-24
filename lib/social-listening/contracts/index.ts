// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/contracts/index.ts — barrel export
// ═══════════════════════════════════════════════════════════════════════

export * from './enums'
export * from './entities'
export type {
  CreateWatchlistDTO, UpdateWatchlistDTO,
  AddKeywordDTO, AddWatchCreatorDTO,
  ListMentionsDTO, MentionStatsDTO,
  CreateAlertRuleDTO, UpdateAlertDTO,
} from './dto'
export {
  createWatchlistSchema, updateWatchlistSchema,
  addKeywordSchema, addWatchCreatorSchema,
  listMentionsSchema, mentionStatsSchema,
  createAlertRuleSchema, updateAlertSchema,
  scanRequestSchema, commentsIngestSchema,
  watchlistPatchSchema, alertRuleCreateSchema, alertRulePatchSchema,
} from './schemas'
