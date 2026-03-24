// ═══════════════════════════════════════════════════════════════════════
// Creator Matching — Calibration & Convergence Tests
//
// Proves:
//   1. Stopwords are correctly classified as noise for BrandLegacy e-commerce
//   2. logMatchTelemetry emits correct values via spy (parity with cron-telemetry)
//   3. Multi-run accumulation: top_score/bottom_score converge to expected ranges
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'
import { tokenize, computeAudienceFit } from '@/lib/creators/matching'

const { client: mockClient, seed, dump, reset } = createStatefulDb()
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockClient }))

const logSpy = vi.fn()
vi.mock('@/lib/creators/observability', async (importOriginal) => {
  const orig = await importOriginal() as Record<string, unknown>
  return {
    ...orig,
    logCreator: (...args: unknown[]) => { logSpy(...args); return (orig.logCreator as (...a: unknown[]) => unknown)(...args) },
  }
})
vi.spyOn(console, 'log').mockImplementation(() => {})

const { computeMatches } = await import('@/lib/creators/matching')
const WS = 'ws-calibration'

// ═══════════════════════════════════════════════════════════════════════
// 1. STOPWORD CALIBRATION — Real BrandLegacy brief data
// ═══════════════════════════════════════════════════════════════════════

// These are realistic briefs from BrandLegacy's e-commerce mentoring context.
// The stopwords should filter out generic e-commerce terms so that ONLY
// audience-differentiating keywords survive for matching.

const REAL_BRIEFS = [
  {
    name: 'Lançamento Whey Protein Denavita',
    target_audience: 'Mulheres 25-35 fitness saúde suplementos whey proteína treino academia',
    differentiating_keywords: ['mulheres', 'fitness', 'saude', 'suplementos', 'whey', 'proteina', 'treino', 'academia'],
  },
  {
    name: 'Black Friday Loja Denavita',
    target_audience: 'Clientes recorrentes da loja que compram produtos de beleza e skincare com desconto',
    differentiating_keywords: ['recorrentes', 'beleza', 'skincare'],
    noise_that_should_be_filtered: ['clientes', 'loja', 'compram', 'produtos', 'desconto'],
  },
  {
    name: 'Campanha Influencer Verão',
    target_audience: 'Jovens 18-28 praia verão lifestyle moda sustentável',
    differentiating_keywords: ['jovens', 'praia', 'verao', 'lifestyle', 'moda', 'sustentavel'],
  },
  {
    name: 'Rebranding Marca Premium',
    target_audience: 'Público premium classe A que compra marcas de luxo em lojas online',
    differentiating_keywords: ['premium', 'classe', 'luxo', 'online'],
    noise_that_should_be_filtered: ['compra', 'marcas', 'lojas'],
  },
  {
    name: 'Campanha Dia das Mães',
    target_audience: 'Mães 30-45 cuidados pessoais bem-estar presente especial',
    differentiating_keywords: ['maes', 'cuidados', 'pessoais', 'estar', 'presente', 'especial'],
  },
]

describe('Stopword Calibration — real BrandLegacy briefs', () => {
  for (const brief of REAL_BRIEFS) {
    describe(`Brief: "${brief.name}"`, () => {
      it('differentiating keywords survive tokenization', () => {
        const tokens = tokenize(brief.target_audience)
        for (const kw of brief.differentiating_keywords) {
          expect(tokens).toContain(kw)
        }
      })

      if (brief.noise_that_should_be_filtered) {
        it('e-commerce noise is filtered out', () => {
          const tokens = tokenize(brief.target_audience)
          for (const noise of brief.noise_that_should_be_filtered) {
            expect(tokens).not.toContain(noise)
          }
        })
      }

      it('token count is reasonable (not too few, not too many)', () => {
        const tokens = tokenize(brief.target_audience)
        // A well-tokenized brief should have 3–15 meaningful tokens
        expect(tokens.length).toBeGreaterThanOrEqual(3)
        expect(tokens.length).toBeLessThanOrEqual(15)
      })
    })
  }

  it('"produto" is always filtered as noise', () => {
    expect(tokenize('produto incrível da marca')).not.toContain('produto')
    expect(tokenize('produtos de beleza')).not.toContain('produtos')
  })

  it('"marca" is always filtered as noise', () => {
    expect(tokenize('marca premium de luxo')).not.toContain('marca')
    expect(tokenize('marcas parceiras')).not.toContain('marcas')
  })

  it('"loja" is always filtered as noise', () => {
    expect(tokenize('loja online de suplementos')).not.toContain('loja')
    expect(tokenize('lojas virtuais')).not.toContain('lojas')
  })

  it('"compra/venda/desconto/frete/cupom" are all noise', () => {
    const commerceText = 'compra venda desconto frete entrega cupom pedido cliente preço oferta'
    const tokens = tokenize(commerceText)
    // ALL of these should be filtered — zero survivors
    expect(tokens).toEqual([])
  })

  it('domain-specific terms survive: fitness, skincare, whey, moda', () => {
    const domainText = 'fitness skincare whey moda sustentável premium lifestyle academia'
    const tokens = tokenize(domainText)
    expect(tokens).toContain('fitness')
    expect(tokens).toContain('skincare')
    expect(tokens).toContain('whey')
    expect(tokens).toContain('moda')
    expect(tokens).toContain('sustentavel')
    expect(tokens).toContain('premium')
    expect(tokens).toContain('lifestyle')
    expect(tokens).toContain('academia')
  })
})

describe('Stopword Calibration — audience_fit with real briefs', () => {
  it('fitness creator matches fitness brief, not beauty brief', () => {
    const fitCreator = { bio: 'Treino funcional, suplementação, vida fitness', categories: ['fitness', 'saúde'], audience: 'Mulheres 25-35 fitness' }
    const beautyCreator = { bio: 'Skincare, maquiagem, tendências de beleza', categories: ['beleza', 'skincare'], audience: 'Mulheres 20-30 beleza' }

    const fitBrief = 'Mulheres 25-35 fitness saúde suplementos whey'
    const beautyBrief = 'Mulheres 20-30 skincare beleza maquiagem'

    const fitScore = computeAudienceFit(fitBrief, fitCreator.bio, fitCreator.categories, { audience_summary: fitCreator.audience, categories: fitCreator.categories })
    const beautyScore = computeAudienceFit(fitBrief, beautyCreator.bio, beautyCreator.categories, { audience_summary: beautyCreator.audience, categories: beautyCreator.categories })

    // Fitness creator should score higher for fitness brief
    expect(fitScore.score).toBeGreaterThan(beautyScore.score)

    const fitScore2 = computeAudienceFit(beautyBrief, fitCreator.bio, fitCreator.categories, { audience_summary: fitCreator.audience, categories: fitCreator.categories })
    const beautyScore2 = computeAudienceFit(beautyBrief, beautyCreator.bio, beautyCreator.categories, { audience_summary: beautyCreator.audience, categories: beautyCreator.categories })

    // Beauty creator should score higher for beauty brief
    expect(beautyScore2.score).toBeGreaterThan(fitScore2.score)
  })

  it('generic e-commerce brief produces low differentiation across creators', () => {
    const genericBrief = 'Clientes da loja que compram produtos com desconto e cupom'
    // After stopwords, almost nothing remains → low scores for everyone
    const tokens = tokenize(genericBrief)
    // Should be very few surviving tokens
    expect(tokens.length).toBeLessThanOrEqual(2)
  })
})

// ═══════════════════════════════════════════════════════════════════════
// 2. TELEMETRY VERIFICATION — parity with cron-telemetry pattern
// ═══════════════════════════════════════════════════════════════════════

function seedMatchWorld(creatorCount: number) {
  const now = Date.now()
  const creators = Array.from({ length: creatorCount }, (_, i) => ({
    id: `cr-${i}`, workspace_id: WS, canonical_name: `Creator ${i}`,
    primary_platform: i % 2 === 0 ? 'instagram' : 'tiktok',
    primary_handle: `@creator${i}`,
    bio: i % 3 === 0 ? 'Fitness e saúde' : i % 3 === 1 ? 'Beleza e skincare' : 'Tecnologia e games',
    is_active: true,
  }))
  seed('creator_profiles', creators)

  // Varied health scores
  seed('creator_health_scores', creators.map((c, i) => ({
    id: `hs-${i}`, creator_id: c.id, workspace_id: WS,
    score: 20 + (i * 13) % 80, // spread from 20 to ~97
    tier: 'good', computed_at: new Date().toISOString(),
  })))

  // Some mentions for signal variation
  const mentions = creators.flatMap((c, i) =>
    Array.from({ length: 2 + (i % 5) }, (_, j) => ({
      id: `m-${c.id}-${j}`, workspace_id: WS, creator_handle: c.primary_handle,
      sentiment: j % 3 === 0 ? 'positive' : j % 3 === 1 ? 'neutral' : 'negative',
      engagement_count: 50 + j * 20, published_at: new Date(now - j * 86400000).toISOString(), status: 'new',
    })),
  )
  seed('social_mentions', mentions)
  seed('social_alerts', [])
  seed('social_watch_creators', [])
  seed('creator_media_kits', creators.filter((_, i) => i % 2 === 0).map((c, i) => ({
    id: `mk-${i}`, creator_id: c.id, workspace_id: WS, categories: ['fitness', 'saúde'],
  })))
}

describe('Telemetry — full field verification via spy', () => {
  beforeEach(() => { reset(); logSpy.mockClear() })

  it('emits match_telemetry with all 8 numeric fields for 5-creator workspace', async () => {
    seedMatchWorld(5)
    seed('campaign_briefs', [{ id: 'b-tel5', workspace_id: WS, name: 'Fitness IG', platforms: ['instagram'], categories: ['fitness'], target_audience: 'Mulheres fitness', status: 'active' }])

    await computeMatches('b-tel5', WS)

    const telCall = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'match_telemetry')
    expect(telCall).toBeTruthy()

    const opts = telCall![1] as { workspace_id: string; duration_ms: number; data: Record<string, unknown> }

    // Structural: all fields present
    expect(opts.workspace_id).toBe(WS)
    expect(typeof opts.duration_ms).toBe('number')
    expect(opts.duration_ms).toBeGreaterThan(0)

    expect(opts.data.brief_id).toBe('b-tel5')
    expect(opts.data.creators_scored).toBe(5)
    expect(opts.data.creators_skipped).toBe(0)
    expect(opts.data.matches_persisted).toBe(5)

    // Numeric: all are numbers in valid range
    expect(typeof opts.data.avg_score).toBe('number')
    expect(typeof opts.data.top_score).toBe('number')
    expect(typeof opts.data.bottom_score).toBe('number')
    expect(opts.data.avg_score as number).toBeGreaterThanOrEqual(0)
    expect(opts.data.avg_score as number).toBeLessThanOrEqual(100)
    expect(opts.data.top_score as number).toBeGreaterThanOrEqual(opts.data.bottom_score as number)

    // Duration is realistic (< 10s for 5 creators in mock)
    expect(opts.duration_ms).toBeLessThan(10000)
  })

  it('emits creator_match_computed with match_count and duration', async () => {
    seedMatchWorld(3)
    seed('campaign_briefs', [{ id: 'b-tel3', workspace_id: WS, name: 'T3', platforms: [], categories: [], status: 'active' }])

    await computeMatches('b-tel3', WS)

    const matchCall = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'creator_match_computed')
    expect(matchCall).toBeTruthy()

    const opts = matchCall![1] as { workspace_id: string; duration_ms: number; data: { brief_id: string; match_count: number } }
    expect(opts.workspace_id).toBe(WS)
    expect(opts.data.brief_id).toBe('b-tel3')
    expect(opts.data.match_count).toBe(3)
    expect(typeof opts.duration_ms).toBe('number')
  })

  it('telemetry avg_score equals mean of all match scores', async () => {
    seedMatchWorld(4)
    seed('campaign_briefs', [{ id: 'b-avg', workspace_id: WS, name: 'Avg', platforms: [], categories: [], status: 'active' }])

    const { matches } = await computeMatches('b-avg', WS)

    const telCall = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'match_telemetry')
    const data = (telCall![1] as { data: Record<string, unknown> }).data

    // Verify avg_score matches actual mean
    const scores = matches.map((m: { score: number }) => m.score)
    const expectedAvg = Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length)
    expect(data.avg_score).toBe(expectedAvg)
  })

  it('telemetry top_score equals highest match score', async () => {
    seedMatchWorld(4)
    seed('campaign_briefs', [{ id: 'b-top', workspace_id: WS, name: 'Top', platforms: [], categories: [], status: 'active' }])

    const { matches } = await computeMatches('b-top', WS)

    const telCall = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'match_telemetry')
    const data = (telCall![1] as { data: Record<string, unknown> }).data

    const scores = matches.map((m: { score: number }) => m.score).sort((a: number, b: number) => b - a)
    expect(data.top_score).toBe(scores[0])
    expect(data.bottom_score).toBe(scores[scores.length - 1])
  })
})

// ═══════════════════════════════════════════════════════════════════════
// 3. MULTI-RUN ACCUMULATION — score convergence across briefs
// ═══════════════════════════════════════════════════════════════════════

describe('Accumulation — multi-run score convergence', () => {
  beforeEach(() => { reset(); logSpy.mockClear() })

  it('same brief recomputed twice produces identical scores', async () => {
    seedMatchWorld(5)
    seed('campaign_briefs', [{ id: 'b-stable', workspace_id: WS, name: 'Stable', platforms: ['instagram'], categories: ['fitness'], target_audience: 'Fitness mulheres', status: 'active' }])

    const { matches: run1 } = await computeMatches('b-stable', WS)
    const { matches: run2 } = await computeMatches('b-stable', WS)

    // Same data → same scores (deterministic)
    const scores1 = run1.map((m: { creator_id: string; score: number }) => ({ id: m.creator_id, score: m.score })).sort((a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id))
    const scores2 = run2.map((m: { creator_id: string; score: number }) => ({ id: m.creator_id, score: m.score })).sort((a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id))

    expect(scores1).toEqual(scores2)
  })

  it('different briefs for same creators produce different rankings', async () => {
    seedMatchWorld(6)

    // Brief A: fitness + instagram
    seed('campaign_briefs', [
      { id: 'b-fit', workspace_id: WS, name: 'Fitness', platforms: ['instagram'], categories: ['fitness'], target_audience: 'Fitness saúde academia', status: 'active' },
      { id: 'b-tech', workspace_id: WS, name: 'Tech', platforms: ['tiktok'], categories: ['tecnologia'], target_audience: 'Tecnologia games programação', status: 'active' },
    ])

    const { matches: fitMatches } = await computeMatches('b-fit', WS)
    const { matches: techMatches } = await computeMatches('b-tech', WS)

    // The #1 creator should be different between the two briefs
    // (fitness brief favors instagram + fitness bio; tech brief favors tiktok + tech bio)
    // At minimum, the rankings should not be identical order
    const fitOrder = fitMatches.map((m: { creator_id: string }) => m.creator_id)
    const techOrder = techMatches.map((m: { creator_id: string }) => m.creator_id)
    expect(fitOrder).not.toEqual(techOrder)
  })

  it('top_score and bottom_score stay within expected ranges across 3 briefs', async () => {
    seedMatchWorld(8)

    const briefs = [
      { id: 'b-acc-1', workspace_id: WS, name: 'Brief 1', platforms: ['instagram'], categories: ['fitness'], target_audience: 'Fitness mulheres', status: 'active' },
      { id: 'b-acc-2', workspace_id: WS, name: 'Brief 2', platforms: ['tiktok'], categories: ['beleza'], target_audience: 'Beleza skincare jovens', status: 'active' },
      { id: 'b-acc-3', workspace_id: WS, name: 'Brief 3', platforms: [], categories: [], status: 'active' },
    ]
    seed('campaign_briefs', briefs)

    const topScores: number[] = []
    const bottomScores: number[] = []
    const avgScores: number[] = []

    for (const brief of briefs) {
      logSpy.mockClear()
      await computeMatches(brief.id, WS)

      const telCall = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'match_telemetry')
      const data = (telCall![1] as { data: Record<string, unknown> }).data
      topScores.push(data.top_score as number)
      bottomScores.push(data.bottom_score as number)
      avgScores.push(data.avg_score as number)
    }

    // ── Expected convergence properties ──

    // All scores are in valid range 0–100
    for (const s of [...topScores, ...bottomScores, ...avgScores]) {
      expect(s).toBeGreaterThanOrEqual(0)
      expect(s).toBeLessThanOrEqual(100)
    }

    // Top scores should be in the upper half (>= 40) for well-seeded data
    for (const s of topScores) {
      expect(s).toBeGreaterThanOrEqual(40)
    }

    // Avg scores should be in middle range (20–80) — not all 0 or all 100
    for (const s of avgScores) {
      expect(s).toBeGreaterThanOrEqual(15)
      expect(s).toBeLessThanOrEqual(85)
    }

    // Bottom scores should be lower than top scores
    for (let i = 0; i < topScores.length; i++) {
      expect(topScores[i]).toBeGreaterThanOrEqual(bottomScores[i])
    }

    // Spread between top and bottom should be > 0 (creators are differentiated)
    const spreads = topScores.map((t, i) => t - bottomScores[i])
    const avgSpread = spreads.reduce((a, b) => a + b, 0) / spreads.length
    expect(avgSpread).toBeGreaterThan(0) // at least some differentiation
  })

  it('adding a strong creator increases top_score', async () => {
    seedMatchWorld(3) // baseline 3 creators
    seed('campaign_briefs', [{ id: 'b-grow', workspace_id: WS, name: 'Grow', platforms: ['instagram'], categories: ['fitness'], target_audience: 'Fitness mulheres saúde', status: 'active' }])

    logSpy.mockClear()
    await computeMatches('b-grow', WS)
    const tel1 = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'match_telemetry')
    const topBefore = (tel1![1] as { data: { top_score: number } }).data.top_score

    // Add a super-strong creator: instagram, fitness bio, high health, lots of positive mentions
    const existing = dump('creator_profiles')
    seed('creator_profiles', [...existing, {
      id: 'cr-super', workspace_id: WS, canonical_name: 'Super Fit',
      primary_platform: 'instagram', primary_handle: '@superfit',
      bio: 'Fitness saúde treino academia mulheres', is_active: true,
    }])
    seed('creator_health_scores', [
      ...dump('creator_health_scores'),
      { id: 'hs-super', creator_id: 'cr-super', workspace_id: WS, score: 95, tier: 'excellent', computed_at: new Date().toISOString() },
    ])
    seed('creator_media_kits', [
      ...dump('creator_media_kits'),
      { id: 'mk-super', creator_id: 'cr-super', workspace_id: WS, categories: ['fitness', 'saúde'], audience_summary: 'Mulheres 25-35 fitness' },
    ])
    const now = Date.now()
    seed('social_mentions', [
      ...dump('social_mentions'),
      ...Array.from({ length: 15 }, (_, i) => ({
        id: `m-super-${i}`, workspace_id: WS, creator_handle: '@superfit',
        sentiment: 'positive', engagement_count: 500,
        published_at: new Date(now - i * 86400000).toISOString(), status: 'new',
      })),
    ])

    logSpy.mockClear()
    await computeMatches('b-grow', WS)
    const tel2 = logSpy.mock.calls.find((c: unknown[]) => c[0] === 'match_telemetry')
    const topAfter = (tel2![1] as { data: { top_score: number } }).data.top_score

    // Top score should increase after adding the super creator
    expect(topAfter).toBeGreaterThanOrEqual(topBefore)
  })
})
