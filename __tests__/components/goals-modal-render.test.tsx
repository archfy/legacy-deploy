// ═══════════════════════════════════════════════════════════════════════
// __tests__/components/goals-modal-render.test.tsx
// Render tests for GoalsModal using @testing-library/react + jsdom.
// @vitest-environment jsdom
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { GoalsModal } from '@/components/performance/GoalsModal'
import type { Goals } from '@/lib/performance/goals'

// Mock observability to avoid console noise
vi.mock('@/lib/performance/observability', () => ({
  logPerformance: vi.fn(() => ({ event: 'mock', service: 'mock', level: 'info', workspace_id: '' })),
}))

const EMPTY_GOALS: Goals = null
const FILLED_GOALS: Goals = {
  meta_receita: 300000, meta_investimento: 50000, meta_cps: 5,
  meta_conversao: 2, meta_ticket: 200, meta_roas: 3,
  days_in_month: 30, current_day: 15,
}
const PLAN_GOALS: Goals = {
  meta_receita: 400000, meta_investimento: 60000, meta_cps: 4,
  meta_conversao: 2.5, meta_ticket: 250, meta_roas: 4,
  days_in_month: 30, current_day: 15,
}

describe('GoalsModal — render', () => {
  it('renders title and description', () => {
    const onSave = vi.fn()
    const onClose = vi.fn()
    render(<GoalsModal currentGoals={EMPTY_GOALS} planGoals={null} daysInMonth={30} currentDay={15} onSave={onSave} onClose={onClose} />)

    expect(screen.getByText('Definir Metas Mensais')).toBeTruthy()
    expect(screen.getByText(/metas são salvas/i)).toBeTruthy()
  })

  it('renders all 6 goal fields', () => {
    const onSave = vi.fn()
    render(<GoalsModal currentGoals={EMPTY_GOALS} planGoals={null} daysInMonth={30} currentDay={15} onSave={onSave} onClose={vi.fn()} />)

    expect(screen.getByText(/Meta Receita/)).toBeTruthy()
    expect(screen.getByText(/Meta Investimento/)).toBeTruthy()
    expect(screen.getByText(/Meta ROAS/)).toBeTruthy()
    expect(screen.getByText(/Meta Ticket/)).toBeTruthy()
    expect(screen.getByText(/Meta Taxa Conversão/)).toBeTruthy()
    expect(screen.getByText(/Meta CPS/)).toBeTruthy()
  })

  it('renders Salvar and Cancelar buttons', () => {
    render(<GoalsModal currentGoals={EMPTY_GOALS} planGoals={null} daysInMonth={30} currentDay={15} onSave={vi.fn()} onClose={vi.fn()} />)

    expect(screen.getByText('Salvar')).toBeTruthy()
    expect(screen.getByText('Cancelar')).toBeTruthy()
  })

  it('calls onClose when Cancelar is clicked', () => {
    const onClose = vi.fn()
    render(<GoalsModal currentGoals={EMPTY_GOALS} planGoals={null} daysInMonth={30} currentDay={15} onSave={vi.fn()} onClose={onClose} />)

    fireEvent.click(screen.getByText('Cancelar'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('calls onSave with Goals object when Salvar is clicked', () => {
    const onSave = vi.fn()
    render(<GoalsModal currentGoals={EMPTY_GOALS} planGoals={null} daysInMonth={30} currentDay={15} onSave={onSave} onClose={vi.fn()} />)

    fireEvent.click(screen.getByText('Salvar'))
    expect(onSave).toHaveBeenCalledTimes(1)

    const saved = onSave.mock.calls[0][0]
    expect(saved).toHaveProperty('meta_receita')
    expect(saved).toHaveProperty('meta_investimento')
    expect(saved).toHaveProperty('meta_roas')
    expect(saved).toHaveProperty('days_in_month', 30)
    expect(saved).toHaveProperty('current_day', 15)
  })

  it('pre-fills fields when currentGoals is provided', () => {
    render(<GoalsModal currentGoals={FILLED_GOALS} planGoals={null} daysInMonth={30} currentDay={15} onSave={vi.fn()} onClose={vi.fn()} />)

    // Fields should have values (masked as BRL)
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
    const nonEmpty = inputs.filter(i => i.value && i.value !== '')
    expect(nonEmpty.length).toBeGreaterThanOrEqual(4)
  })

  it('shows "Importar do Planejamento" when planGoals exists', () => {
    render(<GoalsModal currentGoals={EMPTY_GOALS} planGoals={PLAN_GOALS} daysInMonth={30} currentDay={15} onSave={vi.fn()} onClose={vi.fn()} />)

    expect(screen.getByText(/Importar do Planejamento/)).toBeTruthy()
  })

  it('does NOT show import button when planGoals is null', () => {
    render(<GoalsModal currentGoals={EMPTY_GOALS} planGoals={null} daysInMonth={30} currentDay={15} onSave={vi.fn()} onClose={vi.fn()} />)

    expect(screen.queryByText(/Importar do Planejamento/)).toBeNull()
  })
})
