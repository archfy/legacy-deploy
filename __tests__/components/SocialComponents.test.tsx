/**
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import PostCard from '@/components/social/PostCard'
import FiltersSidebar from '@/components/social/FiltersSidebar'
import ScanStatusBanner from '@/components/social/ScanStatusBanner'
import AlertsList from '@/components/social/AlertsList'
import WatchlistCard from '@/components/social/WatchlistCard'
import MentionsList from '@/components/social/MentionsList'
import MentionsFilters from '@/components/social/MentionsFilters'

describe('PostCard — render', () => {
  it('renders username and mention type', () => {
    render(<PostCard id="1" username="testuser" mention_type="keyword" sentiment="positive" />)
    expect(screen.getByText('@testuser')).toBeDefined()
    expect(screen.getByText('Keyword')).toBeDefined()
    expect(screen.getByText('positive')).toBeDefined()
  })

  it('renders without thumbnail', () => {
    render(<PostCard id="2" caption="Test caption" />)
    expect(screen.getByText('Test caption')).toBeDefined()
    expect(screen.getByText('Sem imagem')).toBeDefined()
  })
})

describe('FiltersSidebar — render', () => {
  it('renders type and sentiment filters', () => {
    render(<FiltersSidebar
      mentionTypes={[{ value: 'keyword', label: 'Keyword' }]}
      sentiments={[{ value: 'positive', label: 'Positivo' }]}
      selectedType="" selectedSentiment=""
      onTypeChange={() => {}} onSentimentChange={() => {}} onClear={() => {}}
    />)
    expect(screen.getByText('Filtros')).toBeDefined()
    expect(screen.getByText('Keyword')).toBeDefined()
    expect(screen.getByText('Positivo')).toBeDefined()
  })
})

describe('ScanStatusBanner — render', () => {
  it('renders never-scanned state', () => {
    render(<ScanStatusBanner lastScanAt={null} lastScanStatus={null} lastScanError={null} mentionsCount={0} />)
    expect(screen.getByText('Nenhum scan realizado ainda.')).toBeDefined()
  })

  it('renders success state', () => {
    render(<ScanStatusBanner lastScanAt={new Date().toISOString()} lastScanStatus="success" lastScanError={null} mentionsCount={42} />)
    expect(screen.getByText('42 menções')).toBeDefined()
  })

  it('renders error state', () => {
    render(<ScanStatusBanner lastScanAt={new Date().toISOString()} lastScanStatus="failed" lastScanError="API timeout" mentionsCount={0} />)
    expect(screen.getByText('Erro no último scan')).toBeDefined()
    expect(screen.getByText('API timeout')).toBeDefined()
  })

  it('renders readiness badges when not ready', () => {
    render(<ScanStatusBanner lastScanAt={null} lastScanStatus={null} lastScanError={null} mentionsCount={0}
      readiness={{ can_fetch_posts: false, can_fetch_comments: false, can_incremental_sync: false, requires_reconnect: true, reason_human: 'Token expirado' }}
    />)
    expect(screen.getByText('Conector não está pronto')).toBeDefined()
    expect(screen.getByText('Token expirado')).toBeDefined()
  })
})

describe('AlertsList — render', () => {
  it('renders empty state', () => {
    render(<AlertsList alerts={[]} />)
    expect(screen.getByText('Nenhum alerta.')).toBeDefined()
  })

  it('renders alert with severity', () => {
    render(<AlertsList alerts={[{
      id: 'a1', severity: 'critical', title: 'Test Alert', body: 'Alert body', status: 'unread', created_at: new Date().toISOString(),
    }]} />)
    expect(screen.getByText('Test Alert')).toBeDefined()
    expect(screen.getByText('critical')).toBeDefined()
  })
})

describe('WatchlistCard — render', () => {
  it('renders name and counts', () => {
    render(<WatchlistCard id="w1" name="My WL" status="active" keyword_count={5} creator_count={3} />)
    expect(screen.getByText('My WL')).toBeDefined()
    expect(screen.getByText('active')).toBeDefined()
    expect(screen.getByText('5 keywords')).toBeDefined()
    expect(screen.getByText('3 creators')).toBeDefined()
  })
})

describe('MentionsList — render', () => {
  it('renders empty state', () => {
    render(<MentionsList mentions={[]} />)
    expect(screen.getByText('Nenhuma menção encontrada.')).toBeDefined()
  })
})

describe('MentionsFilters — render', () => {
  it('renders filter options', () => {
    render(<MentionsFilters typeFilter="" sentimentFilter="" onTypeChange={() => {}} onSentimentChange={() => {}} onClear={() => {}} />)
    expect(screen.getByText('Filtros')).toBeDefined()
  })
})

// ═══ ScanStatusBanner with real health model ═══

describe('ScanStatusBanner — with real health model', () => {
  it('renders readiness badges from real health computation', async () => {
    const { computeSocialHealth } = await import('@/lib/social-listening/health-model')
    const { evaluateOperationalAlerts } = await import('@/lib/social-listening/operational-alerts')

    const health = computeSocialHealth({
      workspace_id: 'ws1', platform: 'instagram',
      last_scan_at: new Date(Date.now() - 2 * 3600000).toISOString(),
      last_scan_status: 'success',
      mentions_last_24h: 15, active_watchlists: 3,
      connector_ready: true,
    })
    const alerts = evaluateOperationalAlerts(health)

    expect(health.freshness).toBe('fresh')
    expect(health.severity).toBe('ok')
    expect(alerts).toHaveLength(0)

    // Render with readiness from health
    render(<ScanStatusBanner
      lastScanAt={health.last_scan_at}
      lastScanStatus={health.last_scan_status}
      lastScanError={null}
      mentionsCount={health.mentions_last_24h}
      readiness={{
        can_fetch_posts: health.connector_ready,
        can_fetch_comments: health.connector_ready,
        can_incremental_sync: health.connector_ready,
      }}
    />)
    expect(screen.getByText('15 menções')).toBeDefined()
    expect(screen.getByText('✓ Posts')).toBeDefined()
  })

  it('renders critical connector state from health model', async () => {
    const { computeSocialHealth } = await import('@/lib/social-listening/health-model')
    const { evaluateOperationalAlerts } = await import('@/lib/social-listening/operational-alerts')

    const health = computeSocialHealth({
      workspace_id: 'ws2', platform: 'instagram',
      last_scan_at: null, last_scan_status: null,
      mentions_last_24h: 0, active_watchlists: 1,
      connector_ready: false,
    })
    const alerts = evaluateOperationalAlerts(health)

    expect(health.connector_ready).toBe(false)
    expect(alerts.some(a => a.code === 'SL-CONN-001')).toBe(true)

    render(<ScanStatusBanner
      lastScanAt={null}
      lastScanStatus={null}
      lastScanError={null}
      mentionsCount={0}
      readiness={{
        can_fetch_posts: false,
        can_fetch_comments: false,
        can_incremental_sync: false,
        requires_reconnect: true,
        reason_human: alerts.find(a => a.code === 'SL-CONN-001')?.message ?? null,
      }}
    />)
    expect(screen.getByText('Conector não está pronto')).toBeDefined()
    expect(screen.getByText('✗ Posts')).toBeDefined()
  })

  it('renders stale state with operational alerts', async () => {
    const { computeSocialHealth } = await import('@/lib/social-listening/health-model')
    const { evaluateOperationalAlerts } = await import('@/lib/social-listening/operational-alerts')

    const health = computeSocialHealth({
      workspace_id: 'ws3', platform: 'instagram',
      last_scan_at: new Date(Date.now() - 50 * 3600000).toISOString(),
      last_scan_status: 'success',
      mentions_last_24h: 0, active_watchlists: 2,
      connector_ready: true,
    })
    const alerts = evaluateOperationalAlerts(health)

    expect(health.freshness).toBe('stale')
    expect(alerts.some(a => a.code === 'SL-STALE-001')).toBe(true)
    expect(alerts.some(a => a.code === 'SL-EMPTY-002')).toBe(true)
  })

  it('renders dedup warning from high hit rate', async () => {
    const { computeSocialHealth } = await import('@/lib/social-listening/health-model')
    const { evaluateOperationalAlerts } = await import('@/lib/social-listening/operational-alerts')

    const health = computeSocialHealth({
      workspace_id: 'ws4', platform: 'instagram',
      last_scan_at: new Date().toISOString(),
      last_scan_status: 'success',
      mentions_last_24h: 5, active_watchlists: 1,
      dedup_hit_rate: 0.95,
    })
    const alerts = evaluateOperationalAlerts(health)

    expect(alerts.some(a => a.code === 'SL-DEDUP-001')).toBe(true)
    expect(alerts.find(a => a.code === 'SL-DEDUP-001')!.message).toContain('95%')
  })
})
