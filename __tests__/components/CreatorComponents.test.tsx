/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

// ═══ CreatorHealthBadge ═══

import CreatorHealthBadge from '@/components/creators/CreatorHealthBadge'

describe('CreatorHealthBadge — render', () => {
  it('renders score and tier label for excellent', () => {
    render(<CreatorHealthBadge score={85} tier="excellent" />)
    expect(screen.getByText('85')).toBeDefined()
    expect(screen.getByText('Excelente')).toBeDefined()
  })

  it('renders score and tier label for poor', () => {
    render(<CreatorHealthBadge score={15} tier="poor" />)
    expect(screen.getByText('15')).toBeDefined()
    expect(screen.getByText('Baixo')).toBeDefined()
  })

  it('renders unknown tier gracefully', () => {
    render(<CreatorHealthBadge score={0} tier="unknown" />)
    expect(screen.getByText('0')).toBeDefined()
    expect(screen.getByText('Sem dados')).toBeDefined()
  })

  it('applies correct color classes per tier', () => {
    const { container } = render(<CreatorHealthBadge score={70} tier="good" />)
    const badge = container.querySelector('span')
    expect(badge?.className).toContain('bg-blue-100')
  })
})

// ═══ CreatorCard ═══

import CreatorCard from '@/components/creators/CreatorCard'

describe('CreatorCard — render', () => {
  const baseCreator = {
    id: 'c1',
    canonical_name: 'Alpha Creator',
    primary_platform: 'instagram',
    primary_handle: 'alpha_ig',
    display_name: 'Alpha',
    avatar_url: null,
    bio: 'Fitness content creator de alto impacto',
    is_active: true,
  }

  it('renders creator name and handle', () => {
    render(<CreatorCard creator={baseCreator} health={null} />)
    expect(screen.getByText('Alpha')).toBeDefined()
    expect(screen.getByText(/@alpha_ig/)).toBeDefined()
  })

  it('renders bio text', () => {
    render(<CreatorCard creator={baseCreator} health={null} />)
    expect(screen.getByText(/Fitness content creator/)).toBeDefined()
  })

  it('renders health badge when health provided', () => {
    render(<CreatorCard creator={baseCreator} health={{ score: 72, tier: 'good' }} />)
    expect(screen.getByText('72')).toBeDefined()
    expect(screen.getByText('Bom')).toBeDefined()
  })

  it('renders initial when no avatar', () => {
    render(<CreatorCard creator={baseCreator} health={null} />)
    expect(screen.getByText('A')).toBeDefined()
  })

  it('calls onClick with creator id', () => {
    const onClick = vi.fn()
    render(<CreatorCard creator={baseCreator} health={null} onClick={onClick} />)
    const btn = screen.getByRole('button')
    fireEvent.click(btn)
    expect(onClick).toHaveBeenCalledWith('c1')
  })

  it('renders platform icon for instagram', () => {
    render(<CreatorCard creator={baseCreator} health={null} />)
    expect(screen.getByText(/📸/)).toBeDefined()
  })
})

// ═══ CreatorFilters ═══

import CreatorFilters from '@/components/creators/CreatorFilters'

describe('CreatorFilters — render', () => {
  it('renders search input', () => {
    render(<CreatorFilters onFilter={() => {}} />)
    expect(screen.getByPlaceholderText('Buscar creator...')).toBeDefined()
  })

  it('renders all platform filter buttons', () => {
    render(<CreatorFilters onFilter={() => {}} />)
    expect(screen.getByText('Todas')).toBeDefined()
    expect(screen.getByText('Instagram')).toBeDefined()
    expect(screen.getByText('TikTok')).toBeDefined()
    expect(screen.getByText('YouTube')).toBeDefined()
    expect(screen.getByText('Twitter')).toBeDefined()
  })

  it('calls onFilter when platform button clicked', () => {
    const onFilter = vi.fn()
    render(<CreatorFilters onFilter={onFilter} />)
    fireEvent.click(screen.getByText('Instagram'))
    expect(onFilter).toHaveBeenCalledWith({ platform: 'instagram', search: undefined })
  })

  it('calls onFilter when search input changes', () => {
    const onFilter = vi.fn()
    render(<CreatorFilters onFilter={onFilter} />)
    fireEvent.change(screen.getByPlaceholderText('Buscar creator...'), { target: { value: 'alpha' } })
    expect(onFilter).toHaveBeenCalledWith({ platform: undefined, search: 'alpha' })
  })
})

// ═══ CreatorMediaKitPanel ═══

import CreatorMediaKitPanel from '@/components/creators/CreatorMediaKitPanel'

describe('CreatorMediaKitPanel — render', () => {
  it('renders empty state with generate button when kit is null', () => {
    render(<CreatorMediaKitPanel kit={null} onGenerate={() => {}} />)
    expect(screen.getByText('Nenhum media kit configurado.')).toBeDefined()
    expect(screen.getByText('Gerar Media Kit')).toBeDefined()
  })

  it('calls onGenerate when button clicked', () => {
    const onGenerate = vi.fn()
    render(<CreatorMediaKitPanel kit={null} onGenerate={onGenerate} />)
    fireEvent.click(screen.getByText('Gerar Media Kit'))
    expect(onGenerate).toHaveBeenCalled()
  })

  it('renders full media kit with all sections', () => {
    const kit = {
      headline: 'Alpha Creator — 150K seguidores',
      short_bio: 'Fitness & lifestyle content',
      categories: ['fitness', 'beleza'],
      audience_summary: '150K seguidores · 3.8% engajamento',
      platform_summary_json: [
        { platform: 'instagram', handle: 'alpha_ig', followers: 100000, engagement_rate: 3.8 },
        { platform: 'tiktok', handle: 'alpha_tk', followers: 50000, engagement_rate: 5.2 },
      ],
      links_json: [
        { label: 'Instagram', url: 'https://instagram.com/alpha_ig' },
      ],
    }
    render(<CreatorMediaKitPanel kit={kit} />)
    expect(screen.getByText('Alpha Creator — 150K seguidores')).toBeDefined()
    expect(screen.getByText('Fitness & lifestyle content')).toBeDefined()
    expect(screen.getByText('fitness')).toBeDefined()
    expect(screen.getByText('beleza')).toBeDefined()
    expect(screen.getByText(/@alpha_ig/)).toBeDefined()
    expect(screen.getByText(/@alpha_tk/)).toBeDefined()
    expect(screen.getByText('Instagram')).toBeDefined()
  })

  it('shows Gerando... when generating', () => {
    render(<CreatorMediaKitPanel kit={null} onGenerate={() => {}} generating={true} />)
    expect(screen.getByText('Gerando...')).toBeDefined()
  })
})

// ═══ CreatorMatchList ═══

import CreatorMatchList from '@/components/creators/CreatorMatchList'

describe('CreatorMatchList — render', () => {
  it('renders empty state', () => {
    render(<CreatorMatchList matches={[]} />)
    expect(screen.getByText(/Nenhum match encontrado/)).toBeDefined()
  })

  it('renders loading state', () => {
    render(<CreatorMatchList matches={[]} loading={true} />)
    expect(screen.getByText('Calculando matches...')).toBeDefined()
  })

  it('renders ranked matches with scores and reasons', () => {
    const matches = [
      {
        id: 'm1',
        score: 82,
        reasons_json: [
          { signal: 'health_score', weight: 0.2, value: 90, detail: 'Health score: 90/100' },
          { signal: 'platform_compatible', weight: 0.15, value: 100, detail: 'Instagram compatível' },
        ],
        creator_profiles: {
          id: 'c1',
          canonical_name: 'Alpha Creator',
          primary_platform: 'instagram',
          primary_handle: 'alpha_ig',
          display_name: 'Alpha',
          avatar_url: null,
        },
      },
      {
        id: 'm2',
        score: 45,
        reasons_json: [
          { signal: 'health_score', weight: 0.2, value: 30, detail: 'Health score: 30/100' },
        ],
        creator_profiles: {
          id: 'c2',
          canonical_name: 'Beta',
          primary_platform: 'tiktok',
          primary_handle: 'beta_tk',
          display_name: null,
          avatar_url: null,
        },
      },
    ]

    render(<CreatorMatchList matches={matches} />)
    // Ranks
    expect(screen.getByText('1')).toBeDefined()
    expect(screen.getByText('2')).toBeDefined()
    // Scores
    expect(screen.getAllByText('82').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('45').length).toBeGreaterThanOrEqual(1)
    // Creator names
    expect(screen.getByText('Alpha')).toBeDefined()
    expect(screen.getByText('Beta')).toBeDefined()
    // Reason signals
    expect(screen.getByText(/Health Score: 90/)).toBeDefined()
  })

  it('calls onCreatorClick when name clicked', () => {
    const onClick = vi.fn()
    const matches = [{
      id: 'm1', score: 70,
      reasons_json: [{ signal: 'health_score', weight: 0.2, value: 70, detail: 'test' }],
      creator_profiles: { id: 'c1', canonical_name: 'Alpha', primary_platform: 'instagram', primary_handle: 'alpha', display_name: 'Alpha', avatar_url: null },
    }]
    render(<CreatorMatchList matches={matches} onCreatorClick={onClick} />)
    fireEvent.click(screen.getByText('Alpha'))
    expect(onClick).toHaveBeenCalledWith('c1')
  })
})

// ═══ BriefForm ═══

import BriefForm from '@/components/creators/BriefForm'

describe('BriefForm — render', () => {
  it('renders form with all required fields', () => {
    render(<BriefForm onSave={() => {}} onCancel={() => {}} />)
    expect(screen.getByPlaceholderText(/Lançamento Verão/)).toBeDefined()
    expect(screen.getByPlaceholderText(/que a campanha precisa alcançar/)).toBeDefined()
    expect(screen.getByPlaceholderText(/Mulheres 25-35/)).toBeDefined()
    expect(screen.getByText('Criar Brief')).toBeDefined()
    expect(screen.getByText('Cancelar')).toBeDefined()
  })

  it('renders platform toggle buttons', () => {
    render(<BriefForm onSave={() => {}} onCancel={() => {}} />)
    expect(screen.getByText('instagram')).toBeDefined()
    expect(screen.getByText('tiktok')).toBeDefined()
    expect(screen.getByText('youtube')).toBeDefined()
    expect(screen.getByText('twitter')).toBeDefined()
  })

  it('calls onCancel when cancel button clicked', () => {
    const onCancel = vi.fn()
    render(<BriefForm onSave={() => {}} onCancel={onCancel} />)
    fireEvent.click(screen.getByText('Cancelar'))
    expect(onCancel).toHaveBeenCalled()
  })

  it('disables save when name is empty', () => {
    render(<BriefForm onSave={() => {}} onCancel={() => {}} />)
    const saveBtn = screen.getByText('Criar Brief')
    expect(saveBtn.hasAttribute('disabled')).toBe(true)
  })

  it('renders edit mode when initial has id', () => {
    render(<BriefForm initial={{ id: 'b-1', name: 'Existing Brief' }} onSave={() => {}} onCancel={() => {}} />)
    expect(screen.getByText('Editar Brief')).toBeDefined()
    expect(screen.getByText('Salvar')).toBeDefined()
  })

  it('shows Salvando... when saving', () => {
    render(<BriefForm initial={{ name: 'Test' }} onSave={() => {}} onCancel={() => {}} saving={true} />)
    expect(screen.getByText('Salvando...')).toBeDefined()
  })
})
