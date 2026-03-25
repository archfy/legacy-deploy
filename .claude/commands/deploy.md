# /deploy — Deploy autônomo para produção

> **Protocolo: Intake → Armed → Proof → Exec** (`.claude/AGENT-PROTOCOL.md`)
> INTAKE: absorver tarefa "deploy" → extrair famílias → congelar Ω → b=1
> ARMED: resolver f(x)=1+x/10 → heartbeat=10/9 → desbloquear execução
> Verbo: FAÇO + DELEGO. Ωobj = deploy completo para produção
> Ωcrit = build success + tests green + smoke pass
> Se step falha → CATₓ sobre o erro. Output DEVE conter TaskResult + Proof₁₀/₉.

Executar o pipeline completo de deploy. Seguir EXATAMENTE esta sequência:

## Pre-flight checks

1. Verificar que estamos no branch correto (`main` ou branch de release)
2. Verificar que não há alterações não commitadas: `git status --porcelain`
3. Verificar que `.env.local` existe (ou `.env.production` para Vercel)

## Pipeline

### Step 1: Validação de tipos
```bash
npm run typecheck
```
Se falhar → PARAR. Reportar erros de tipo.

### Step 2: Lint
```bash
npm run lint
```
Se falhar → PARAR. Reportar erros de lint.

### Step 3: Testes
```bash
npm test
```
Se falhar → PARAR. Reportar testes falhando.

### Step 4: Build
```bash
npm run build
```
Se falhar → PARAR. Reportar erros de build.

### Step 5: Deploy

**Vercel (default):**
```bash
npx vercel --prod --yes
```

**Docker (fallback):**
```bash
docker build -t brandlegacy-members:latest .
docker compose up -d
```

### Step 6: Smoke test
```bash
node scripts/deploy/smoke-test.mjs
```

### Step 7: Report
Gerar relatório com:
- Commit hash
- Branch
- Testes passados/total
- Build time
- Deploy target (vercel/docker)
- Status final