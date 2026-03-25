# /add-component — Criar novo componente React

> **Protocolo: Intake → Armed → Proof → Exec** (`.claude/AGENT-PROTOCOL.md`)
> INTAKE: absorver tarefa "add-component" → extrair famílias → congelar Ω → b=1
> ARMED: resolver f(x)=1+x/10 → heartbeat=10/9 → desbloquear execução
> Verbo: CRIO. Ωobj = componente React funcional e tipado
> Ωin = domain + name. Ωout = .tsx + teste + export
> Ωcrit = typecheck + renderiza + zero any
> Output DEVE conter TaskResult + Proof₁₀/₉.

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