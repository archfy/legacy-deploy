# /add-route — Criar nova API route

> **Protocolo: Intake → Armed → Proof → Exec** (`.claude/AGENT-PROTOCOL.md`)
> INTAKE: absorver tarefa "add-route" → extrair famílias → congelar Ω → b=1
> ARMED: resolver f(x)=1+x/10 → heartbeat=10/9 → desbloquear execução
> Verbo: CRIO. Ωobj = API route funcional
> Ωin = domain + action + method. Ωout = route.ts + teste
> Ωcon = verifyWorkspaceAccess() + Zod + error handling
> Ωcrit = typecheck + teste passa. Output DEVE conter TaskResult + Proof₁₀/₉.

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