# /add-route — Criar nova API route

> **CATₓ ATIVO** — Ler `.claude/AGENT-PROTOCOL.md` antes de executar.
> Heartbeat: 10/9. Verbo: CRIO. Nova route = novo artefato.
> Ωobj = API route funcional seguindo padrões do projeto
> Ωin = domain + action + method
> Ωout = arquivo route.ts + teste de integração
> Ωcon = verifyWorkspaceAccess() + Zod validation + error handling
> Ωcrit = typecheck passa + teste passa + pattern consistente

Gerar uma nova API route seguindo os padrões do projeto.

## Parâmetros
- `domain`: domínio da rota (integrations, performance, social, etc.)
- `action`: nome da ação (ex: sync, callback, webhook)
- `method`: GET, POST, PUT, DELETE, PATCH

## Template

Arquivo: `app/api/{domain}/{action}/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess } from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseBody } from '@/lib/api-schemas'
import { z } from 'zod'

// Zod schema para validação do body
const bodySchema = z.object({
  // definir campos aqui
})

export async function POST(request: NextRequest) {
  try {
    // 1. Auth + workspace access
    const { workspace, user } = await verifyWorkspaceAccess(request)

    // 2. Parse e validar body
    const body = await parseBody(request, bodySchema)

    // 3. Lógica de negócio
    const supabase = createAdminClient()
    // ...

    // 4. Response
    return NextResponse.json({ success: true, data: {} })
  } catch (error) {
    console.error(`[API] {domain}/{action} error:`, error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request body', details: error.flatten() },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
```

## Checklist pós-criação
1. Adicionar teste em `__tests__/integration/{domain}-{action}.test.ts`
2. Adicionar documentação se rota pública em `docs/API.md`
3. Se rota cron → adicionar em `vercel.json`
4. Rodar `npm run typecheck && npm test`
