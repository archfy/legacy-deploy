/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

// ═══ PipelineCard ═══

import PipelineCard from '@/components/pipeline/PipelineCard'

describe('PipelineCard — render', () => {
  it('renders title and entity type icon', () => {
    render(<PipelineCard id="c1" title="Alpha Creator" entityType="creator" priority="high" score={82} />)
    expect(screen.getByText('Alpha Creator')).toBeDefined()
    expect(screen.getByText('👤')).toBeDefined()
  })

  it('renders subtitle when provided', () => {
    render(<PipelineCard id="c2" title="Test" subtitle="@alpha" entityType="mention" priority="medium" score={0} />)
    expect(screen.getByText('@alpha')).toBeDefined()
  })

  it('renders score when > 0', () => {
    render(<PipelineCard id="c3" title="Test" entityType="ad" priority="critical" score={95} />)
    expect(screen.getByText('95')).toBeDefined()
  })

  it('hides score when 0', () => {
    const { container } = render(<PipelineCard id="c4" title="Test" entityType="post" priority="low" score={0} />)
    expect(container.textContent).not.toContain('0')
  })

  it('calls onClick with id', () => {
    const onClick = vi.fn()
    render(<PipelineCard id="c5" title="Click Me" entityType="alert" priority="medium" score={50} onClick={onClick} />)
    fireEvent.click(screen.getByRole('button'))
    expect(onClick).toHaveBeenCalledWith('c5')
  })

  it('applies priority border color', () => {
    const { container } = render(<PipelineCard id="c6" title="Test" entityType="creator" priority="critical" score={0} />)
    expect(container.querySelector('button')?.className).toContain('border-red-400')
  })
})

// ═══ PipelineBoard (via PipelineColumn) ═══

import PipelineBoard from '@/components/pipeline/PipelineBoard'

describe('PipelineBoard — render', () => {
  const cards = [
    { id: '1', title: 'Card A', subtitle: null, entity_type: 'creator', priority: 'high', score: 80, stage: 'inbox' },
    { id: '2', title: 'Card B', subtitle: null, entity_type: 'mention', priority: 'medium', score: 40, stage: 'triage' },
    { id: '3', title: 'Card C', subtitle: null, entity_type: 'ad', priority: 'low', score: 20, stage: 'inbox' },
  ]

  it('renders all 8 stage columns', () => {
    render(<PipelineBoard cards={[]} />)
    expect(screen.getByText('Inbox')).toBeDefined()
    expect(screen.getByText('Triagem')).toBeDefined()
    expect(screen.getByText('Shortlist')).toBeDefined()
    expect(screen.getByText('Contatado')).toBeDefined()
    expect(screen.getByText('Negociando')).toBeDefined()
    expect(screen.getByText('Aprovado')).toBeDefined()
    expect(screen.getByText('Ativo')).toBeDefined()
    expect(screen.getByText('Arquivado')).toBeDefined()
  })

  it('distributes cards to correct columns', () => {
    render(<PipelineBoard cards={cards} />)
    expect(screen.getByText('Card A')).toBeDefined()
    expect(screen.getByText('Card B')).toBeDefined()
    expect(screen.getByText('Card C')).toBeDefined()
  })

  it('shows count per column', () => {
    render(<PipelineBoard cards={cards} />)
    // Inbox has 2 cards, triage has 1
    expect(screen.getAllByText('2').length).toBeGreaterThanOrEqual(1)
  })

  it('calls onCardClick', () => {
    const onClick = vi.fn()
    render(<PipelineBoard cards={cards} onCardClick={onClick} />)
    fireEvent.click(screen.getByText('Card A'))
    expect(onClick).toHaveBeenCalledWith('1')
  })

  it('shows Vazio in empty columns', () => {
    render(<PipelineBoard cards={[]} />)
    expect(screen.getAllByText('Vazio').length).toBe(8)
  })
})

// ═══ AdMonitorCard ═══

import AdMonitorCard from '@/components/ads/AdMonitorCard'

describe('AdMonitorCard — render', () => {
  it('renders campaign name and platform icon', () => {
    render(<AdMonitorCard id="af1" entityType="creator" entityId="c-1" adPlatform="meta" campaignName="Summer 2026" adName="Reel #1" status="active" observedAt="2026-03-21T00:00:00Z" />)
    expect(screen.getByText('Summer 2026')).toBeDefined()
    expect(screen.getByText('🔵')).toBeDefined()
    expect(screen.getByText('Reel #1')).toBeDefined()
  })

  it('renders status badge', () => {
    render(<AdMonitorCard id="af2" entityType="post" entityId="p-1" adPlatform="google" campaignName="Winter" adName={null} status="paused" observedAt="2026-03-21T00:00:00Z" />)
    expect(screen.getByText('paused')).toBeDefined()
  })

  it('renders entity info', () => {
    render(<AdMonitorCard id="af3" entityType="mention" entityId="m-1" adPlatform="tiktok" campaignName={null} adName={null} status="ended" observedAt="2026-03-21T00:00:00Z" />)
    expect(screen.getByText('mention · m-1')).toBeDefined()
  })

  it('shows fallback when no campaign name', () => {
    render(<AdMonitorCard id="af4" entityType="creator" entityId="c-1" adPlatform="other" campaignName={null} adName={null} status="active" observedAt="2026-03-21T00:00:00Z" />)
    expect(screen.getByText('Campanha sem nome')).toBeDefined()
  })

  it('calls onClick', () => {
    const onClick = vi.fn()
    render(<AdMonitorCard id="af5" entityType="creator" entityId="c-1" adPlatform="meta" campaignName="Test" adName={null} status="active" observedAt="2026-03-21T00:00:00Z" onClick={onClick} />)
    fireEvent.click(screen.getByRole('button'))
    expect(onClick).toHaveBeenCalledWith('af5')
  })
})

// ═══ AdMonitorFilters ═══

import AdMonitorFilters from '@/components/ads/AdMonitorFilters'

describe('AdMonitorFilters — render', () => {
  it('renders platform buttons', () => {
    render(<AdMonitorFilters platform="" entityType="" onPlatformChange={() => {}} onEntityTypeChange={() => {}} />)
    expect(screen.getByText('Todas')).toBeDefined()
    expect(screen.getByText('Meta')).toBeDefined()
    expect(screen.getByText('Google')).toBeDefined()
    expect(screen.getByText('TikTok')).toBeDefined()
  })

  it('renders entity type buttons', () => {
    render(<AdMonitorFilters platform="" entityType="" onPlatformChange={() => {}} onEntityTypeChange={() => {}} />)
    expect(screen.getByText('Todos')).toBeDefined()
    expect(screen.getByText('Creator')).toBeDefined()
    expect(screen.getByText('Post')).toBeDefined()
  })

  it('calls onPlatformChange when platform button clicked', () => {
    const onPlatform = vi.fn()
    render(<AdMonitorFilters platform="" entityType="" onPlatformChange={onPlatform} onEntityTypeChange={() => {}} />)
    fireEvent.click(screen.getByText('Meta'))
    expect(onPlatform).toHaveBeenCalledWith('meta')
  })

  it('calls onEntityTypeChange when entity button clicked', () => {
    const onEntity = vi.fn()
    render(<AdMonitorFilters platform="" entityType="" onPlatformChange={() => {}} onEntityTypeChange={onEntity} />)
    fireEvent.click(screen.getByText('Creator'))
    expect(onEntity).toHaveBeenCalledWith('creator')
  })

  it('highlights active platform', () => {
    render(<AdMonitorFilters platform="meta" entityType="" onPlatformChange={() => {}} onEntityTypeChange={() => {}} />)
    const metaBtn = screen.getByText('Meta')
    expect(metaBtn.className).toContain('bg-blue-600')
  })
})

// ═══ AdMonitorDetail ═══

import AdMonitorDetail from '@/components/ads/AdMonitorDetail'

describe('AdMonitorDetail — render', () => {
  const flag = {
    id: 'af-detail', entity_type: 'creator' as const, entity_id: 'c-1', ad_platform: 'meta' as const,
    external_ad_id: 'fb-123', campaign_name: 'Summer 2026', adset_name: 'Women 25-35',
    ad_name: 'Carousel #2', status: 'active' as const, observed_at: '2026-03-21T10:00:00Z',
    metadata_json: {},
  }

  it('returns null when not open', () => {
    const { container: detailContainer } = render(<AdMonitorDetail flag={flag} open={false} onClose={() => {}} />)
    expect(detailContainer.innerHTML).toBe('')
  })

  it('renders all ad fields when open', () => {
    render(<AdMonitorDetail flag={flag} open={true} onClose={() => {}} />)
    expect(screen.getByText('Detalhe do Ad')).toBeDefined()
    expect(screen.getByText('meta')).toBeDefined()
    expect(screen.getByText('Summer 2026')).toBeDefined()
    expect(screen.getByText('Women 25-35')).toBeDefined()
    expect(screen.getByText('Carousel #2')).toBeDefined()
    expect(screen.getByText('creator · c-1')).toBeDefined()
    expect(screen.getByText('fb-123')).toBeDefined()
  })

  it('renders status badge', () => {
    render(<AdMonitorDetail flag={flag} open={true} onClose={() => {}} />)
    expect(screen.getByText('active')).toBeDefined()
  })

  it('calls onClose when X clicked', () => {
    const onClose = vi.fn()
    render(<AdMonitorDetail flag={flag} open={true} onClose={onClose} />)
    fireEvent.click(screen.getByText('×'))
    expect(onClose).toHaveBeenCalled()
  })

  it('renders unlink button when onUnlink provided', () => {
    render(<AdMonitorDetail flag={flag} open={true} onClose={() => {}} onUnlink={() => {}} />)
    expect(screen.getByText('Desvincular')).toBeDefined()
  })

  it('calls onUnlink with flag id', () => {
    const onUnlink = vi.fn()
    render(<AdMonitorDetail flag={flag} open={true} onClose={() => {}} onUnlink={onUnlink} />)
    fireEvent.click(screen.getByText('Desvincular'))
    expect(onUnlink).toHaveBeenCalledWith('af-detail')
  })

  it('hides unlink button when onUnlink not provided', () => {
    render(<AdMonitorDetail flag={flag} open={true} onClose={() => {}} />)
    expect(screen.queryByText('Desvincular')).toBeNull()
  })
})

// ═══ CardDetailDrawer ═══

import CardDetailDrawer from '@/components/pipeline/CardDetailDrawer'

const MOCK_DETAIL = {
  card: {
    id: 'card-1', title: 'Alpha Creator', subtitle: 'Top fitness creator',
    entity_type: 'creator', entity_id: 'c-1', stage: 'shortlisted',
    priority: 'high', score: 82, status: 'open', created_at: '2026-03-21T10:00:00Z',
  },
  events: [
    { id: 'ev-1', event_type: 'created', from_stage: null, to_stage: 'inbox', created_at: '2026-03-20T10:00:00Z' },
    { id: 'ev-2', event_type: 'moved', from_stage: 'inbox', to_stage: 'shortlisted', created_at: '2026-03-21T10:00:00Z' },
  ],
  ad_flags: [
    { id: 'af-1', ad_platform: 'meta', campaign_name: 'Summer', ad_name: 'Reel #1', status: 'active' },
  ],
  enriched: {
    profile: { canonical_name: 'Alpha', primary_handle: '@alpha' },
    health: { score: 82, tier: 'excellent', signals: { mention_frequency: 80, sentiment_trend: 75 } },
    recent_mentions: [
      { id: 'm-1', sentiment: 'positive', engagement_count: 500, published_at: '2026-03-21T08:00:00Z' },
    ],
    related_cards: [
      { id: 'card-1', stage: 'shortlisted', title: 'Alpha on Creators', board_scope: 'creators' },
      { id: 'rc-1', stage: 'triage', title: 'Alpha on Ads', board_scope: 'ads' },
    ],
  },
}

describe('CardDetailDrawer — render', () => {
  beforeEach(() => {
    // Mock global fetch to return detail
    vi.stubGlobal('fetch', vi.fn(() =>
      Promise.resolve({ json: () => Promise.resolve({ detail: MOCK_DETAIL }) }),
    ))
  })

  afterEach(() => { vi.unstubAllGlobals() })

  it('returns null when not open', () => {
    const { container } = render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={false} onClose={() => {}} />)
    expect(container.children.length).toBe(0)
  })

  it('renders card title when open', async () => {
    render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={true} onClose={() => {}} />)
    // Wait for fetch to resolve
    const title = await screen.findByText('Alpha Creator')
    expect(title).toBeDefined()
  })

  it('renders subtitle', async () => {
    render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={true} onClose={() => {}} />)
    const sub = await screen.findByText('Top fitness creator')
    expect(sub).toBeDefined()
  })

  it('renders entity type icon and id', async () => {
    render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={true} onClose={() => {}} />)
    const entityId = await screen.findByText('c-1')
    expect(entityId).toBeDefined()
  })

  it('renders stage badge', async () => {
    render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={true} onClose={() => {}} />)
    const badge = await screen.findByText('Shortlist')
    expect(badge).toBeDefined()
  })

  it('renders health score from enrichment', async () => {
    render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={true} onClose={() => {}} />)
    const score = await screen.findByText('82')
    expect(score).toBeDefined()
    const tier = await screen.findByText('excellent')
    expect(tier).toBeDefined()
  })

  it('renders health signals grid', async () => {
    render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={true} onClose={() => {}} />)
    const signal = await screen.findByText('mention frequency')
    expect(signal).toBeDefined()
  })

  it('renders recent mentions with sentiment', async () => {
    render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={true} onClose={() => {}} />)
    const heading = await screen.findByText('Menções Recentes')
    expect(heading).toBeDefined()
    const sentiment = await screen.findByText('positive')
    expect(sentiment).toBeDefined()
  })

  it('renders ad flags section', async () => {
    render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={true} onClose={() => {}} />)
    const heading = await screen.findByText('Uso em Anúncios')
    expect(heading).toBeDefined()
    // Ad platform is rendered as font-medium text
    const platform = await screen.findByText('meta')
    expect(platform).toBeDefined()
  })

  it('renders timeline events', async () => {
    render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={true} onClose={() => {}} />)
    const created = await screen.findByText('created')
    expect(created).toBeDefined()
    const moved = await screen.findByText('moved')
    expect(moved).toBeDefined()
  })

  it('renders move buttons when onMove provided', async () => {
    render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={true} onClose={() => {}} onMove={() => {}} />)
    const moveLabel = await screen.findByText('Mover para')
    expect(moveLabel).toBeDefined()
    // Should show all stages except current (shortlisted)
    const inbox = await screen.findByText('Inbox')
    expect(inbox).toBeDefined()
  })

  it('calls onMove when move button clicked', async () => {
    const onMove = vi.fn()
    render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={true} onClose={() => {}} onMove={onMove} />)
    const triageBtn = await screen.findByText('Triagem')
    fireEvent.click(triageBtn)
    expect(onMove).toHaveBeenCalledWith('card-1', 'triage')
  })

  it('calls onClose when X clicked', async () => {
    const onClose = vi.fn()
    render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={true} onClose={onClose} />)
    const closeBtn = await screen.findByText('×')
    fireEvent.click(closeBtn)
    expect(onClose).toHaveBeenCalled()
  })

  it('renders related cards section from enrichment', async () => {
    render(<CardDetailDrawer cardId="card-1" workspaceId="ws-1" open={true} onClose={() => {}} />)
    const heading = await screen.findByText('Outros boards')
    expect(heading).toBeDefined()
    // The related card text: "ads · Triagem · Alpha on Ads"
    const relatedCard = await screen.findByText(/Alpha on Ads/)
    expect(relatedCard).toBeDefined()
  })
})
