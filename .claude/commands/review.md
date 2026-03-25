# /review — Code review automatizado

> **Protocolo: Intake → Armed → Proof → Exec** (`.claude/AGENT-PROTOCOL.md`)
> INTAKE: absorver diff → extrair famílias → congelar Ω → b=1
> ARMED: resolver f(x)=1+x/10 → heartbeat=10/9 → desbloquear execução
> Verbo: AVALIO + COMPARO. Ωobj = avaliar qualidade do código
> Ωin = diff. Ωout = report PASS/WARN/FAIL
> Ωcrit = zero FAIL para merge. Ωcon = CLAUDE.md Critical Rules
> Output DEVE conter TaskResult + Proof₁₀/₉.

Analisar diff atual ou arquivo específico com checklist de qualidade.

## Escopo

Se nenhum arquivo especificado, revisar o diff staged:
```bash
git diff --cached --name-only
```

Se nenhum diff staged, revisar últimos arquivos modificados:
```bash
git diff --name-only HEAD~1
```

## Checklist por arquivo

### TypeScript / React
- [ ] Zero `any` novo (warn em legado, error em código novo)
- [ ] Imports usando alias `@/`
- [ ] Error handling adequado (try/catch em async, NextResponse com status)
- [ ] Sem secrets hardcoded — tudo via `env.ts`
- [ ] Props tipadas (sem `Record<string, any>`)

### API Routes
- [ ] Usa `verifyWorkspaceAccess()` para routes workspace-scoped
- [ ] Rate limiting aplicado (ou justificativa para pular)
- [ ] Retorna `NextResponse.json()` com status code correto
- [ ] Valida body com Zod (`parseBody()` de `api-schemas.ts`)
- [ ] Não expõe dados de outros workspaces (RLS check)

### Supabase Queries
- [ ] Usa client correto (`createAdminClient` vs `createClient`)
- [ ] Filtra por `workspace_id` quando aplicável
- [ ] Não faz `select *` — lista campos explícitos
- [ ] Handles `.error` do Supabase response

### Components
- [ ] Sem `useEffect` desnecessário (React Compiler cuida de memoization)
- [ ] Server Components por default — `'use client'` só quando necessário
- [ ] Accessibility: labels, alt text, keyboard navigation
- [ ] Loading/error states tratados

### Security
- [ ] CSRF: POST/PUT/DELETE protegidos
- [ ] XSS: DOMPurify para HTML externo
- [ ] SQL injection: queries parametrizadas (Supabase client já faz)
- [ ] Secrets: nenhum em client-side code (`NEXT_PUBLIC_` apenas para públicos)

## Output
Para cada arquivo, reportar:
- **PASS** — nenhum problema encontrado
- **WARN** — problemas menores, pode prosseguir
- **FAIL** — problema crítico, deve corrigir antes de merge