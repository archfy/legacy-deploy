# Skill: Testing

## Framework
- **Vitest** 4.x com `environment: 'node'`
- **Testing Library** para component tests (jsdom via test file)
- **Globals** habilitados (`describe`, `it`, `expect` sem import)

## Estrutura
```
__tests__/
├── lib/              # Unit tests — lógica pura
├── integration/      # Integration tests — fluxos completos
├── components/       # Component tests — React Testing Library
├── providers/        # Provider tests — Instagram, etc.
├── api/              # API route tests
└── helpers/          # Test utilities
    ├── mock-supabase.ts    # Mock do Supabase client
    └── stateful-db.ts      # Simulated DB for stateful tests
```

## Convenções

### Naming
- Arquivo: `{domínio}-{aspecto}.test.ts` (ex: `marketplace-alerts.test.ts`)
- Describe: nome do módulo/função
- It: `it('should {behavior} when {condition}')`

### Mocks
```typescript
// Mock Supabase
import { createMockSupabase } from '../helpers/mock-supabase'
const { supabase, mockFrom } = createMockSupabase()

// Mock env
vi.mock('@/lib/env', () => ({
  env: { SUPABASE_SERVICE_ROLE_KEY: 'test-key', ... }
}))
```

### Patterns
- **Unit:** testar função pura isolada, sem side effects
- **Integration:** testar fluxo A→B→C com mocks de DB
- **Component:** `render()` + `screen.getByText()` + `fireEvent`
- **Conformance:** validar contratos (JSON schemas, types, invariants)

## Rodar
```bash
npm test                     # Todos
npm test -- file.test.ts     # Arquivo específico
npm run test:watch           # Watch mode
npm test -- --reporter=verbose  # Detalhado
```

## Config
- `vitest.config.ts` — configuração central
- Alias `@/` resolve para root
- Ambiente: `node` (não `jsdom` por default — component tests configuram individualmente)
- `setupFiles: []` — sem setup global
