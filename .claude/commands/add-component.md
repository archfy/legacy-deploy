# /add-component — Criar novo componente React

> **CATₓ ATIVO** — Ler `.claude/AGENT-PROTOCOL.md` antes de executar.
> Heartbeat: 10/9. Verbo: CRIO. Componente = novo artefato visual.
> Ωobj = componente React funcional e tipado
> Ωin = domain + name + server/client
> Ωout = arquivo .tsx + teste + export
> Ωcrit = typecheck passa + renderiza sem erro + props tipadas (zero any)

## Parâmetros
- `domain`: pasta do componente (dashboard, performance, social, etc.)
- `name`: nome PascalCase do componente

## Regras
1. **Server Component por default** — só adicionar `'use client'` se usar hooks/events
2. **Props tipadas** — interface explícita, nunca `any`
3. **Tailwind CSS 4** — classes utilitárias, sem CSS modules
4. **Sem useEffect desnecessário** — React Compiler cuida de memoization

## Template Server Component

Arquivo: `components/{domain}/{name}.tsx`

```tsx
interface {Name}Props {
  workspaceId: string
  // adicionar props
}

export function {Name}({ workspaceId }: {Name}Props) {
  return (
    <div className="rounded-lg border p-4">
      {/* conteúdo */}
    </div>
  )
}
```

## Template Client Component

```tsx
'use client'

import { useState } from 'react'

interface {Name}Props {
  // props
}

export function {Name}({ ...props }: {Name}Props) {
  const [state, setState] = useState(/* initial */)

  return (
    <div className="rounded-lg border p-4">
      {/* conteúdo interativo */}
    </div>
  )
}
```

## Checklist pós-criação
1. Criar teste em `__tests__/components/{name}.test.tsx`
2. Exportar de `components/{domain}/index.ts` se existir barrel
3. `npm run typecheck`
