import { describe, it, expect } from 'vitest'
import * as fs from 'fs'

function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('Social Contracts — enums', () => {
  const src = read('lib/social-listening/contracts/enums.ts')
  it.each(['MentionType', 'Sentiment', 'WatchlistStatus', 'KeywordMatchMode', 'AlertSeverity', 'AlertStatus', 'AlertRuleType', 'MentionStatus', 'Platform', 'MonitorType'])(
    'exports enum %s', (name) => { expect(src).toContain(`export enum ${name}`) }
  )
})

describe('Social Contracts — entities', () => {
  const src = read('lib/social-listening/contracts/entities.ts')
  it.each(['Watchlist', 'WatchKeyword', 'WatchCreator', 'SocialMention', 'SocialComment', 'SocialAlert', 'SocialAlertRule', 'MentionStats'])(
    'exports interface %s', (name) => { expect(src).toContain(`export interface ${name}`) }
  )
  it('entities use workspace_id not org_id', () => {
    expect(src).toContain('workspace_id')
    expect(src).not.toContain('org_id')
  })
})

describe('Social Contracts — dto', () => {
  const src = read('lib/social-listening/contracts/dto.ts')
  it.each(['CreateWatchlistDTO', 'UpdateWatchlistDTO', 'AddKeywordDTO', 'AddWatchCreatorDTO', 'ListMentionsDTO', 'MentionStatsDTO', 'CreateAlertRuleDTO', 'UpdateAlertDTO'])(
    'exports %s', (name) => { expect(src).toContain(`export interface ${name}`) }
  )
})

describe('Social Contracts — schemas (Zod)', () => {
  const src = read('lib/social-listening/contracts/schemas.ts')
  it('imports zod', () => { expect(src).toContain("from 'zod'") })
  it.each(['createWatchlistSchema', 'updateWatchlistSchema', 'addKeywordSchema', 'addWatchCreatorSchema', 'listMentionsSchema', 'mentionStatsSchema', 'createAlertRuleSchema', 'updateAlertSchema'])(
    'exports %s', (name) => { expect(src).toContain(`export const ${name}`) }
  )
})

describe('Social Contracts — barrel index', () => {
  const src = read('lib/social-listening/contracts/index.ts')
  it('re-exports enums, entities, dto, schemas', () => {
    expect(src).toContain("from './enums'")
    expect(src).toContain("from './entities'")
    expect(src).toContain("from './dto'")
    expect(src).toContain("from './schemas'")
  })
})
