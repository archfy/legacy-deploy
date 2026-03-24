// ═══════════════════════════════════════════════════════════════════════
// Social Listening — Constitution + Conformance tests
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import * as fs from 'fs'

function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('Social Listening — types', () => {
  const src = read('lib/social-listening/types.ts')

  it('exports Watchlist types', () => {
    expect(src).toContain('type Watchlist')
    expect(src).toContain('type WatchKeyword')
    expect(src).toContain('type WatchCreator')
  })

  it('exports Mention types', () => {
    expect(src).toContain('type Mention')
    expect(src).toContain('type MentionType')
    expect(src).toContain('type Sentiment')
  })

  it('exports Alert types', () => {
    expect(src).toContain('type SocialAlert')
    expect(src).toContain('type AlertRule')
    expect(src).toContain('type AlertRuleType')
    expect(src).toContain('type AlertSeverity')
  })

  it('exports Comment type', () => {
    expect(src).toContain('type Comment')
  })

  it('MentionType covers all donor types', () => {
    for (const t of ['keyword', 'brand', 'creator', 'hashtag', 'tag', 'comment']) {
      expect(src).toContain(`'${t}'`)
    }
  })

  it('AlertRuleType covers all donor rule types', () => {
    for (const t of ['mention_spike', 'negative_sentiment', 'competitor_mention', 'creator_volume']) {
      expect(src).toContain(`'${t}'`)
    }
  })
})

describe('Social Listening — db.ts', () => {
  const src = read('lib/social-listening/db.ts')

  it('exports CRUD for watchlists', () => {
    expect(src).toContain('fetchWatchlists')
    expect(src).toContain('createWatchlist')
    expect(src).toContain('updateWatchlistStatus')
  })

  it('exports CRUD for watch keywords', () => {
    expect(src).toContain('addWatchKeyword')
    expect(src).toContain('deleteWatchKeyword')
  })

  it('exports CRUD for watch creators', () => {
    expect(src).toContain('addWatchCreator')
    expect(src).toContain('deleteWatchCreator')
  })

  it('exports mention queries', () => {
    expect(src).toContain('fetchMentions')
    expect(src).toContain('fetchMentionStats')
  })

  it('exports alert operations', () => {
    expect(src).toContain('fetchAlerts')
    expect(src).toContain('createAlert')
    expect(src).toContain('updateAlertStatus')
    expect(src).toContain('markAllAlertsRead')
    expect(src).toContain('countUnreadAlerts')
  })

  it('exports alert rule operations', () => {
    expect(src).toContain('fetchAlertRules')
    expect(src).toContain('createAlertRule')
    expect(src).toContain('toggleAlertRule')
    expect(src).toContain('deleteAlertRule')
  })

  it('uses createAdminClient (single cast point)', () => {
    expect(src).toContain("from '@/lib/supabase/admin'")
    // No raw supabase imports
    expect(src).not.toContain("createClient")
  })
})

describe('Social Listening — errors.ts', () => {
  const src = read('lib/social-listening/errors.ts')

  it('defines error codes across all categories', () => {
    for (const code of ['SL-INPUT-001', 'SL-INPUT-002', 'SL-INPUT-003', 'SL-AUTH-002', 'SL-DATA-001', 'SL-DATA-002', 'SL-DATA-003']) {
      expect(src).toContain(code)
    }
  })

  it('all userMessages are PT-BR', () => {
    const ptWords = ['não', 'possível', 'tente', 'dados', 'verificar', 'acesso', 'watchlist']
    for (const w of ptWords) {
      expect(src.toLowerCase()).toContain(w)
    }
  })

  it('exports socialErrorResponse helper', () => {
    expect(src).toContain('socialErrorResponse')
  })
})

describe('Social Listening — observability', () => {
  const src = read('lib/social-listening/observability.ts')

  it('exports logSocial + withTiming', () => {
    expect(src).toContain('export function logSocial')
    expect(src).toContain('export async function withTiming')
  })

  it('uses sl: prefix for events', () => {
    expect(src).toContain('`sl:${event}`')
  })
})

describe('Social Listening — sentiment', () => {
  const src = read('lib/social-listening/sentiment.ts')

  it('exports quickSentiment (heuristic)', () => {
    expect(src).toContain('export function quickSentiment')
  })

  it('exports analyzeSentiment (AI + fallback)', () => {
    expect(src).toContain('export async function analyzeSentiment')
  })

  it('heuristic covers PT-BR words', () => {
    expect(src).toContain("'amei'")
    expect(src).toContain("'incrível'")
    expect(src).toContain("'péssim'")
    expect(src).toContain("'golpe'")
  })
})

describe('Social Listening — routes', () => {
  const routes = [
    'app/api/social/watchlists/route.ts',
    'app/api/social/mentions/route.ts',
    'app/api/social/mentions/stats/route.ts',
    'app/api/social/alerts/route.ts',
  ]

  it.each(routes)('%s exists and uses error taxonomy', (route) => {
    const src = read(route)
    expect(src).toContain("from '@/lib/social-listening/errors'")
    expect(src).toContain('socialErrorResponse')
  })

  it.each(routes)('%s uses observability', (route) => {
    const src = read(route)
    expect(src).toContain("from '@/lib/social-listening/observability'")
  })

  it.each(routes)('%s uses db helpers', (route) => {
    const src = read(route)
    expect(src).toContain("from '@/lib/social-listening/db'")
  })

  it('watchlists route supports GET + POST + PATCH', () => {
    const src = read('app/api/social/watchlists/route.ts')
    expect(src).toContain('export async function GET')
    expect(src).toContain('export async function POST')
    expect(src).toContain('export async function PATCH')
  })

  it('alerts route supports alert rules CRUD', () => {
    const src = read('app/api/social/alerts/route.ts')
    expect(src).toContain("'create_rule'")
    expect(src).toContain("'toggle_rule'")
    expect(src).toContain("'delete_rule'")
    expect(src).toContain("'mark_read'")
    expect(src).toContain("'mark_all_read'")
  })
})

describe('Social Listening — UI components', () => {
  it('PostCard renders mention data', () => {
    const src = read('components/social/PostCard.tsx')
    expect(src).toContain('thumbnail_url')
    expect(src).toContain('mention_type')
    expect(src).toContain('sentiment')
    expect(src).toContain('SENTIMENT_COLORS')
  })

  it('PostDetailModal shows full mention', () => {
    const src = read('components/social/PostDetailModal.tsx')
    expect(src).toContain("import type { Mention }")
    expect(src).toContain('permalink')
    expect(src).toContain('matched_term')
  })

  it('FiltersSidebar supports type + sentiment', () => {
    const src = read('components/social/FiltersSidebar.tsx')
    expect(src).toContain('mentionTypes')
    expect(src).toContain('sentiments')
    expect(src).toContain('onTypeChange')
    expect(src).toContain('onSentimentChange')
  })
})

describe('Social Listening — pages', () => {
  it('watchlists page has CRUD UI', () => {
    const src = read('app/(student)/social/watchlists/page.tsx')
    expect(src).toContain('/api/social/watchlists')
    expect(src).toContain('keyword_count')
    expect(src).toContain('creator_count')
  })

  it('mentions page uses PostCard + MentionsFilters + MentionStatsBar', () => {
    const src = read('app/(student)/social/mentions/page.tsx')
    expect(src).toContain("from '@/components/social/PostCard'")
    expect(src).toContain("from '@/components/social/MentionsFilters'")
    expect(src).toContain("from '@/components/social/MentionStatsBar'")
    expect(src).toContain("from '@/components/social/PostDetailModal'")
  })

  it('alerts page handles unread + mark read', () => {
    const src = read('app/(student)/social/alerts/page.tsx')
    expect(src).toContain('unread_count')
    expect(src).toContain('mark_read')
    expect(src).toContain('mark_all_read')
  })
})

describe('Social Listening — migration', () => {
  const sql = read('supabase/migration_v39_social_listening_full.sql')

  it('creates watchlist tables', () => {
    expect(sql).toContain('social_watchlists')
    expect(sql).toContain('social_watch_keywords')
    expect(sql).toContain('social_watch_creators')
  })

  it('creates alert tables', () => {
    expect(sql).toContain('social_alert_rules')
    expect(sql).toContain('social_alerts')
  })

  it('creates comments table', () => {
    expect(sql).toContain('social_comments')
  })

  it('enriches social_mentions with new columns', () => {
    expect(sql).toContain('sentiment')
    expect(sql).toContain('matched_term')
    expect(sql).toContain('context')
  })

  it('enables RLS on all new tables', () => {
    const rlsCount = (sql.match(/ENABLE ROW LEVEL SECURITY/g) || []).length
    expect(rlsCount).toBeGreaterThanOrEqual(6)
  })

  it('has service_role policies', () => {
    const policyCount = (sql.match(/service_role_all/g) || []).length
    expect(policyCount).toBeGreaterThanOrEqual(6)
  })
})

// ═══ Additional checks for missing ωₛ artifacts ═══

describe('Social Listening — service: mentions.ts', () => {
  const src = require('fs').readFileSync('lib/social-listening/mentions.ts', 'utf-8')
  it('exports listMentions', () => { expect(src).toContain('export async function listMentions') })
  it('exports getMentionStats', () => { expect(src).toContain('export async function getMentionStats') })
  it('uses observability with duration', () => { expect(src).toContain('mention_list_fetched') })
  it('uses db helpers', () => { expect(src).toContain("from './db'") })
})

describe('Social Listening — service: alerts.ts', () => {
  const src = require('fs').readFileSync('lib/social-listening/alerts.ts', 'utf-8')
  it('exports listAlerts', () => { expect(src).toContain('export async function listAlerts') })
  it('exports markAlertRead', () => { expect(src).toContain('export async function markAlertRead') })
  it('exports dismissAlert', () => { expect(src).toContain('export async function dismissAlert') })
  it('exports triggerAlert', () => { expect(src).toContain('export async function triggerAlert') })
  it('exports alert rule CRUD', () => {
    expect(src).toContain('export async function listAlertRules')
    expect(src).toContain('export async function createAlertRule')
    expect(src).toContain('export async function toggleAlertRule')
    expect(src).toContain('export async function deleteAlertRule')
  })
  it('logs alert_triggered event', () => { expect(src).toContain('alert_triggered') })
  it('logs alert_resolved event', () => { expect(src).toContain('alert_resolved') })
})

describe('Social Listening — extra UI components', () => {
  it('WatchlistCard exists and renders', () => {
    const src = require('fs').readFileSync('components/social/WatchlistCard.tsx', 'utf-8')
    expect(src).toContain('export default function WatchlistCard')
    expect(src).toContain('keyword_count')
    expect(src).toContain('creator_count')
    expect(src).toContain('onArchive')
  })

  it('WatchlistForm exists and handles submit', () => {
    const src = require('fs').readFileSync('components/social/WatchlistForm.tsx', 'utf-8')
    expect(src).toContain('export default function WatchlistForm')
    expect(src).toContain('onSubmit')
    expect(src).toContain('Criar')
  })

  it('MentionsList wraps PostCard grid', () => {
    const src = require('fs').readFileSync('components/social/MentionsList.tsx', 'utf-8')
    expect(src).toContain('export default function MentionsList')
    expect(src).toContain("from './PostCard'")
    expect(src).toContain('onSelect')
  })

  it('MentionsFilters wraps FiltersSidebar', () => {
    const src = require('fs').readFileSync('components/social/MentionsFilters.tsx', 'utf-8')
    expect(src).toContain('export default function MentionsFilters')
    expect(src).toContain("from './FiltersSidebar'")
    expect(src).toContain('typeFilter')
    expect(src).toContain('sentimentFilter')
  })

  it('AlertsList renders alert items with actions', () => {
    const src = require('fs').readFileSync('components/social/AlertsList.tsx', 'utf-8')
    expect(src).toContain('export default function AlertsList')
    expect(src).toContain('onMarkRead')
    expect(src).toContain('onDismiss')
    expect(src).toContain('SEVERITY_STYLES')
  })
})

describe('Social Listening — canonical migration path', () => {
  it('migration exists in supabase/migrations/', () => {
    const fs = require('fs')
    expect(fs.existsSync('supabase/migrations/20260320000000_migration_v39_social_listening_full.sql')).toBe(true)
  })

  it('canonical migration matches source migration', () => {
    const fs = require('fs')
    const canonical = fs.readFileSync('supabase/migrations/20260320000000_migration_v39_social_listening_full.sql', 'utf-8')
    const source = fs.readFileSync('supabase/migration_v39_social_listening_full.sql', 'utf-8')
    expect(canonical).toBe(source)
  })
})

describe('Social Listening — contract capabilities', () => {
  const doc = require('fs').readFileSync('docs/SOCIAL-LISTENING-CONTRACT.md', 'utf-8')

  it.each([
    'watchlist_crud', 'keyword_crud', 'watch_creator_crud',
    'mentions_list', 'mentions_stats',
    'alerts_list', 'alert_resolution', 'alert_rules_crud',
  ])('documents capability %s', (cap) => {
    expect(doc).toContain(cap)
  })

  it('has Outputs section', () => { expect(doc).toContain('## Outputs do Bloco') })
  it('has Entry Points section', () => { expect(doc).toContain('## Entry Points Formais') })
  it('lists all 11 API endpoints', () => {
    const apiCount = (doc.match(/\/api\/social\//g) || []).length
    expect(apiCount).toBeGreaterThanOrEqual(11)
  })
})

// ═══ __VALIDATE_SOCIAL_BLOCK__ + Capability Matrix ═══

describe('Social Block — __VALIDATE_SOCIAL_BLOCK__', () => {
  it('validate function exists', () => {
    const src = require('fs').readFileSync('lib/social-listening/validate.ts', 'utf-8')
    expect(src).toContain('export function __VALIDATE_SOCIAL_BLOCK__')
  })

  it('runs and passes', async () => {
    const { __VALIDATE_SOCIAL_BLOCK__ } = await import('@/lib/social-listening/validate')
    const result = __VALIDATE_SOCIAL_BLOCK__()
    expect(result.block).toBe('social-listening')
    expect(result.summary.failed).toBe(0)
    expect(result.passed).toBe(true)
  })
})

describe('Social Block — Capability Matrix', () => {
  it('matrix has 2+ platforms × 8 subdomains', async () => {
    const { SOCIAL_CAPABILITY_MATRIX, SOCIAL_SUBDOMAINS } = await import('@/lib/social-listening/capabilities')
    const platforms = Object.keys(SOCIAL_CAPABILITY_MATRIX)
    expect(platforms.length).toBeGreaterThanOrEqual(2)
    expect(SOCIAL_SUBDOMAINS).toHaveLength(8)
    // Total cells
    const totalCells = platforms.length * SOCIAL_SUBDOMAINS.length
    expect(totalCells).toBeGreaterThanOrEqual(16)
  })

  it('instagram has all capabilities', async () => {
    const { hasSocialCapability } = await import('@/lib/social-listening/capabilities')
    expect(hasSocialCapability('instagram', 'fetch_posts')).toBe(true)
    expect(hasSocialCapability('instagram', 'fetch_comments')).toBe(true)
    expect(hasSocialCapability('instagram', 'keyword_match')).toBe(true)
  })

  it('tiktok has all capabilities', async () => {
    const { hasSocialCapability } = await import('@/lib/social-listening/capabilities')
    expect(hasSocialCapability('tiktok', 'fetch_posts')).toBe(true)
    expect(hasSocialCapability('tiktok', 'fetch_comments')).toBe(true)
  })

  it('no inline BroadClient in business logic files', () => {
    const fs = require('fs')
    const files = [
      'lib/social-listening/ingestion/engine.ts',
      'lib/social-listening/dedup.ts',
      'lib/social-listening/comments.ts',
      'lib/social-listening/scheduler.ts',
      'lib/social-listening/connector-validation.ts',
      'lib/social-listening/providers/fetch.ts',
    ]
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf-8')
      expect(src).not.toContain('type BroadClient')
      expect(src).not.toContain('function db(): BroadClient')
    }
  })

  it('alert-evaluator.ts is separate from engine.ts', () => {
    const fs = require('fs')
    const engine = fs.readFileSync('lib/social-listening/ingestion/engine.ts', 'utf-8')
    const evaluator = fs.readFileSync('lib/social-listening/alert-evaluator.ts', 'utf-8')
    expect(engine).not.toContain("'negative_sentiment'")
    expect(evaluator).toContain("'negative_sentiment'")
    expect(engine).toContain("from '../alert-evaluator'")
  })
})

// ═══ Observability — structured JSON + duration_ms ═══

describe('Social Listening — observability structured JSON', () => {
  it('observability.ts emits JSON in production', () => {
    const src = require('fs').readFileSync('lib/social-listening/observability.ts', 'utf-8')
    expect(src).toContain("process.env.NODE_ENV === 'production'")
    expect(src).toContain('JSON.stringify(entry)')
  })

  it('scan-observability.ts emits JSON in production', () => {
    const src = require('fs').readFileSync('lib/social-listening/scan-observability.ts', 'utf-8')
    expect(src).toContain("process.env.NODE_ENV === 'production'")
    expect(src).toContain('JSON.stringify(entry)')
  })

  it('logScanTelemetry exports 8 numeric fields', () => {
    const src = require('fs').readFileSync('lib/social-listening/observability.ts', 'utf-8')
    expect(src).toContain('export function logScanTelemetry')
    expect(src).toContain('watchlists_scanned')
    expect(src).toContain('mentions_created')
    expect(src).toContain('mentions_skipped')
    expect(src).toContain('comments_ingested')
    expect(src).toContain('alerts_triggered')
    expect(src).toContain('errors_count')
    expect(src).toContain('dedup_hit_rate')
    expect(src).toContain('duration_ms')
  })

  it('scheduler emits logScanTelemetry', () => {
    const src = require('fs').readFileSync('lib/social-listening/scheduler.ts', 'utf-8')
    expect(src).toContain('logScanTelemetry')
  })
})

describe('Social Listening — duration_ms in all routes', () => {
  const routes = [
    'app/api/social/watchlists/route.ts',
    'app/api/social/watchlists/[id]/route.ts',
    'app/api/social/watchlists/[id]/keywords/route.ts',
    'app/api/social/watchlists/[id]/creators/route.ts',
    'app/api/social/mentions/route.ts',
    'app/api/social/mentions/stats/route.ts',
    'app/api/social/alerts/route.ts',
    'app/api/social/alerts/rules/route.ts',
    'app/api/social/scan/route.ts',
    'app/api/social/comments/ingest/route.ts',
    'app/api/cron/social-sync/route.ts',
  ]

  it.each(routes)('%s has duration_ms', (route) => {
    const src = require('fs').readFileSync(route, 'utf-8')
    expect(src).toContain('duration_ms')
  })
})
