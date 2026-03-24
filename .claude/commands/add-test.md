# /add-test — Criar novo teste

> **CATₓ ATIVO** — Ler `.claude/AGENT-PROTOCOL.md` antes de executar.
> Heartbeat: 10/9. Verbo: CRIO + VERIFICO. Teste = criar verificação formal.
> Ωobj = teste que valida comportamento esperado de um módulo
> Ωin = type + domain + aspect + módulo alvo
> Ωout = arquivo .test.ts(x) que roda isolado e na suite
> Ωcrit = teste passa isolado + passa na suite completa + mocks limpados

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
