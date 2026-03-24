// ═══════════════════════════════════════════════════════════════════════
// lib/creators/matching.ts
// Creator ↔ Brief matching engine.
// Produces ranked, explainable matches.
//
// Signals:
//   1. platform_compatible  — creator has matching platform
//   2. category_compatible  — creator categories overlap brief categories
//   3. audience_fit         — creator audience matches brief target
//   4. health_score         — latest health score
//   5. sentiment_recent     — sentiment from mentions last 30d
//   6. engagement           — avg engagement rate
//   7. negative_alert_penalty — penalization for recent negative alerts
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'
import { logCreator, withTiming } from './observability'
import type { CampaignBrief, CreatorProfile, MatchReason, CreatorMatch } from './contracts'

// ── Signal weights (sum = 1.0) ───────────────────────────────────────

const MATCH_WEIGHTS = {
  platform_compatible: 0.15,
  category_compatible: 0.20,
  audience_fit: 0.10,
  health_score: 0.20,
  sentiment_recent: 0.15,
  engagement: 0.10,
  negative_alert_penalty: 0.10,
} as const

// ── Rate-limit: max creators scored per invocation ───────────────────

const MAX_CREATORS_PER_BATCH = parseInt(process.env.CI_MATCH_BATCH_SIZE ?? '100', 10)
const SCORE_CONCURRENCY = parseInt(process.env.CI_MATCH_CONCURRENCY ?? '5', 10)

// ── Consolidated telemetry ───────────────────────────────────────────

export type MatchTelemetry = {
  workspace_id: string
  brief_id: string
  creators_scored: number
  creators_skipped: number
  matches_persisted: number
  avg_score: number
  top_score: number
  bottom_score: number
  duration_ms: number
}

export function logMatchTelemetry(telemetry: MatchTelemetry) {
  return logCreator('match_telemetry', {
    workspace_id: telemetry.workspace_id,
    duration_ms: telemetry.duration_ms,
    data: {
      brief_id: telemetry.brief_id,
      creators_scored: telemetry.creators_scored,
      creators_skipped: telemetry.creators_skipped,
      matches_persisted: telemetry.matches_persisted,
      avg_score: telemetry.avg_score,
      top_score: telemetry.top_score,
      bottom_score: telemetry.bottom_score,
    },
  })
}

// ── Matching engine ──────────────────────────────────────────────────

type ScoredCreator = {
  creator: CreatorProfile
  score: number
  reasons: MatchReason[]
}

/**
 * Compute matches for a brief against all active creators in the workspace.
 * Rate-limited to MAX_CREATORS_PER_BATCH with SCORE_CONCURRENCY parallel scoring.
 * Persists results and emits consolidated telemetry.
 */
export async function computeMatches(briefId: string, workspaceId: string): Promise<{
  matches: CreatorMatch[]
  error: string | null
}> {
  const { result, duration_ms } = await withTiming(async () => {
    // Load brief
    const { data: briefData, error: bErr } = await db.fetchBriefById(briefId, workspaceId)
    if (bErr || !briefData) return { matches: [], error: bErr ? String(bErr) : 'brief_not_found', telemetry: null }
    const brief = briefData as CampaignBrief

    // Load all active creators
    const { data: creatorsData } = await db.fetchCreators(workspaceId, { is_active: true })
    const allCreators = (creatorsData ?? []) as CreatorProfile[]

    if (allCreators.length === 0) return { matches: [], error: null, telemetry: null }

    // Rate-limit: cap at MAX_CREATORS_PER_BATCH
    const creators = allCreators.slice(0, MAX_CREATORS_PER_BATCH)
    const skipped = allCreators.length - creators.length

    // Score with bounded concurrency
    const scored: ScoredCreator[] = []
    for (let i = 0; i < creators.length; i += SCORE_CONCURRENCY) {
      const batch = creators.slice(i, i + SCORE_CONCURRENCY)
      const results = await Promise.all(
        batch.map(creator => scoreCreator(creator, brief, workspaceId)),
      )
      for (let j = 0; j < batch.length; j++) {
        scored.push({ creator: batch[j], score: results[j].score, reasons: results[j].reasons })
      }
    }

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score)

    // Clear old matches, persist new ones
    await db.deleteMatchesByBrief(briefId)

    const persisted: CreatorMatch[] = []
    for (const s of scored) {
      const { data } = await db.upsertMatch({
        workspace_id: workspaceId,
        brief_id: briefId,
        creator_id: s.creator.id,
        score: s.score,
        reasons_json: s.reasons as unknown as unknown[],
      })
      if (data) persisted.push(data as CreatorMatch)
    }

    // Compute telemetry
    const scores = scored.map(s => s.score)
    const telemetry: Omit<MatchTelemetry, 'duration_ms'> = {
      workspace_id: workspaceId,
      brief_id: briefId,
      creators_scored: scored.length,
      creators_skipped: skipped,
      matches_persisted: persisted.length,
      avg_score: scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
      top_score: scores.length > 0 ? scores[0] : 0,
      bottom_score: scores.length > 0 ? scores[scores.length - 1] : 0,
    }

    return { matches: persisted, error: null, telemetry }
  })

  // Emit consolidated telemetry
  if (result.telemetry) {
    logMatchTelemetry({ ...result.telemetry, duration_ms })
  }

  logCreator('creator_match_computed', {
    workspace_id: workspaceId,
    duration_ms,
    data: { brief_id: briefId, match_count: result.matches.length },
  })

  return { matches: result.matches, error: result.error }
}

/**
 * Get persisted matches for a brief (no re-computation).
 */
export async function getMatches(briefId: string, workspaceId: string): Promise<{
  matches: CreatorMatch[]
  error: string | null
}> {
  const { data, error } = await db.fetchMatchesByBrief(briefId, workspaceId)
  if (error) return { matches: [], error: String(error) }
  return { matches: (data ?? []) as CreatorMatch[], error: null }
}

// ── Per-creator scoring ──────────────────────────────────────────────

async function scoreCreator(
  creator: CreatorProfile,
  brief: CampaignBrief,
  workspaceId: string,
): Promise<{ score: number; reasons: MatchReason[] }> {
  const reasons: MatchReason[] = []

  // 1. Platform compatible
  const briefPlatforms = brief.platforms ?? []
  const platformMatch = briefPlatforms.length === 0 || briefPlatforms.includes(creator.primary_platform)
  const platformScore = platformMatch ? 100 : 0
  reasons.push({
    signal: 'platform_compatible',
    weight: MATCH_WEIGHTS.platform_compatible,
    value: platformScore,
    detail: platformMatch
      ? `Plataforma ${creator.primary_platform} compatível com brief`
      : `Plataforma ${creator.primary_platform} não listada no brief`,
  })

  // 2. Category compatible
  const { data: kitData } = await db.fetchMediaKit(creator.id)
  const kit = kitData as { categories?: string[] } | null
  const creatorCats = kit?.categories ?? []
  const briefCats = brief.categories ?? []
  const catOverlap = briefCats.length === 0
    ? 100
    : creatorCats.length === 0
      ? 30
      : Math.round((creatorCats.filter((c: string) => briefCats.includes(c)).length / briefCats.length) * 100)
  reasons.push({
    signal: 'category_compatible',
    weight: MATCH_WEIGHTS.category_compatible,
    value: catOverlap,
    detail: `${creatorCats.filter((c: string) => briefCats.includes(c)).length}/${briefCats.length} categorias em comum`,
  })

  // 3. Audience fit — keyword overlap between brief.target_audience and creator bio/categories/audience_summary
  const audienceScore = computeAudienceFit(brief.target_audience ?? '', creator.bio ?? '', creatorCats, kit)
  reasons.push({
    signal: 'audience_fit',
    weight: MATCH_WEIGHTS.audience_fit,
    value: audienceScore.score,
    detail: audienceScore.detail,
  })

  // 4. Health score
  const { data: healthData } = await db.fetchLatestHealthScore(creator.id, workspaceId)
  const health = healthData as { score: number } | null
  const healthScore = health?.score ?? 50
  reasons.push({
    signal: 'health_score',
    weight: MATCH_WEIGHTS.health_score,
    value: healthScore,
    detail: `Health score: ${healthScore}/100`,
  })

  // 5. Sentiment recent
  const { data: mentionsData } = await db.fetchMentionSignals(workspaceId, creator.primary_handle, 30)
  const mentions = (mentionsData ?? []) as Array<{ sentiment: string | null; engagement_count: number }>
  const posCount = mentions.filter(m => m.sentiment === 'positive').length
  const totalWithSentiment = mentions.filter(m => m.sentiment).length
  const sentimentScore = totalWithSentiment > 0 ? Math.round((posCount / totalWithSentiment) * 100) : 50
  reasons.push({
    signal: 'sentiment_recent',
    weight: MATCH_WEIGHTS.sentiment_recent,
    value: sentimentScore,
    detail: `${posCount}/${totalWithSentiment} menções positivas (30d)`,
  })

  // 6. Engagement
  const avgEng = mentions.length > 0
    ? mentions.reduce((s, m) => s + (m.engagement_count ?? 0), 0) / mentions.length
    : 0
  const engScore = Math.min(100, Math.round(Math.log10(avgEng + 1) * 25))
  reasons.push({
    signal: 'engagement',
    weight: MATCH_WEIGHTS.engagement,
    value: engScore,
    detail: `Engajamento médio: ${Math.round(avgEng)}`,
  })

  // 7. Negative alert penalty
  const { data: alertsData } = await db.fetchAlertSignals(workspaceId, creator.primary_handle, 30)
  const allAlerts = (alertsData ?? []) as Array<{ severity: string; payload?: string }>
  const creatorAlerts = allAlerts.filter(a => {
    try {
      const p = typeof a.payload === 'string' ? JSON.parse(a.payload) : a.payload
      return p?.creator_handle === creator.primary_handle
    } catch { return false }
  })
  const negAlerts = creatorAlerts.filter(a => a.severity === 'high' || a.severity === 'critical').length
  const alertScore = negAlerts === 0 ? 100 : negAlerts === 1 ? 60 : negAlerts === 2 ? 30 : 0
  reasons.push({
    signal: 'negative_alert_penalty',
    weight: MATCH_WEIGHTS.negative_alert_penalty,
    value: alertScore,
    detail: negAlerts === 0 ? 'Sem alertas negativos recentes' : `${negAlerts} alerta(s) negativo(s) nos últimos 30d`,
  })

  // Weighted sum
  const totalScore = Math.round(
    reasons.reduce((sum, r) => sum + r.value * r.weight, 0),
  )

  return { score: totalScore, reasons }
}

// ── Audience fit — keyword overlap engine ────────────────────────────

const STOPWORDS = new Set([
  // Portuguese grammar
  'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'a', 'o', 'as', 'os',
  'um', 'uma', 'para', 'com', 'por', 'no', 'na', 'nos', 'nas', 'que',
  'se', 'ao', 'ou', 'entre', 'mais', 'como', 'seu', 'sua', 'seus', 'suas',
  'este', 'esta', 'esse', 'essa', 'aquele', 'aquela', 'isso', 'isto',
  'muito', 'bem', 'ja', 'tambem', 'ainda', 'ate', 'sobre', 'sem', 'quando',
  // English grammar
  'the', 'and', 'for', 'with', 'in', 'of', 'to', 'is', 'at', 'on', 'by',
  // E-commerce BR noise (too generic to differentiate audiences)
  'produto', 'produtos', 'marca', 'marcas', 'loja', 'lojas', 'compra',
  'compras', 'compram', 'comprar', 'venda', 'vendas', 'vendem', 'vender',
  'preco', 'precos', 'oferta', 'ofertas', 'desconto', 'descontos',
  'frete', 'entrega', 'entregas', 'cliente', 'clientes',
  'pedido', 'pedidos', 'cupom', 'cupons', 'pagamento', 'pagamentos',
])

/**
 * Tokenize text: lowercase, strip accents, split on non-alpha, remove stopwords, min 2 chars.
 */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')    // strip accents
    .replace(/[^a-z0-9\s]/g, ' ')       // non-alpha → space
    .split(/\s+/)
    .filter(t => t.length >= 2 && !STOPWORDS.has(t))
}

/**
 * Compute audience fit by keyword overlap between brief target_audience
 * and creator's text signals (bio, categories, audience_summary).
 *
 * Returns 0–100 score + human-readable detail.
 */
export function computeAudienceFit(
  briefAudience: string,
  creatorBio: string,
  creatorCategories: string[],
  kit: { audience_summary?: string; categories?: string[] } | null,
): { score: number; detail: string } {
  // No audience requirement → neutral fit (80)
  if (!briefAudience.trim()) {
    return { score: 80, detail: 'Sem requisito específico de audiência no brief' }
  }

  // Tokenize brief audience keywords
  const briefTokens = tokenize(briefAudience)
  if (briefTokens.length === 0) {
    return { score: 80, detail: 'Requisito de audiência sem keywords acionáveis' }
  }

  // Build creator text corpus from all available signals
  const creatorCorpus = [
    creatorBio,
    ...creatorCategories,
    kit?.audience_summary ?? '',
    ...(kit?.categories ?? []),
  ].join(' ')

  const creatorTokens = new Set(tokenize(creatorCorpus))

  // Count matches
  const matched = briefTokens.filter(t => creatorTokens.has(t))
  const matchRatio = matched.length / briefTokens.length

  // No creator text → low baseline
  if (creatorTokens.size === 0) {
    return { score: 30, detail: 'Creator sem bio/categorias/audiência para comparar' }
  }

  // Score: 0-100 based on match ratio with bonus for high overlap
  const rawScore = Math.round(matchRatio * 100)
  const score = Math.min(100, rawScore)

  const detail = matched.length > 0
    ? `${matched.length}/${briefTokens.length} keywords da audiência encontradas (${matched.slice(0, 5).join(', ')})`
    : `0/${briefTokens.length} keywords da audiência encontradas`

  return { score, detail }
}
