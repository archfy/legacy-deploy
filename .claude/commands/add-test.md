# /add-test — Criar novo teste

> **Protocolo: Intake → Armed → Proof → Exec** (`.claude/AGENT-PROTOCOL.md`)
> INTAKE: absorver tarefa "add-test" → extrair famílias → congelar Ω → b=1
> ARMED: resolver f(x)=1+x/10 → heartbeat=10/9 → desbloquear execução
> Verbo: CRIO + VERIFICO. Ωobj = teste que valida comportamento
> Ωin = type + domain + aspect. Ωout = .test.ts(x)
> Ωcrit = passa isolado + passa na suite + mocks limpados
> Output DEVE conter TaskResult + Proof₁₀/₉.

## Parâmetros
- `type`: unit | integration | component
- `domain`: domínio (marketplace, social, performance, etc.)
- `aspect`: aspecto sendo testado (alerts, lifecycle, conformance, etc.)

## Templates

### Unit Test (`__tests__/lib/{domain}-{aspect}.test.ts`)
```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock dependencies
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}))

describe('{Domain} — {Aspect}', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should {expected behavior}', () => {
    // Arrange
    // Act
    // Assert
    expect(true).toBe(true)
  })
})
```

### Integration Test (`__tests__/integration/{domain}-{aspect}.test.ts`)
```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createMockSupabase } from '../helpers/mock-supabase'

describe('[Integration] {Domain} — {Aspect}', () => {
  const { supabase, mockFrom } = createMockSupabase()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should complete full flow', async () => {
    // Setup mocks
    // Execute flow
    // Verify outcomes
  })
})
```

### Component Test (`__tests__/components/{Name}.test.tsx`)
```typescript
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { {Name} } from '@/components/{domain}/{Name}'

// Mock server-only modules
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}))

describe('{Name}', () => {
  it('should render correctly', () => {
    render(<{Name} />)
    expect(screen.getByText('expected text')).toBeInTheDocument()
  })
})
```

## Checklist
- [ ] Teste roda isolado: `npm test -- {arquivo}.test.ts`
- [ ] Teste roda na suite completa: `npm test`
- [ ] Mocks limpados em `beforeEach`
- [ ] Nenhum side-effect entre testes