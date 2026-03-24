# /deploy — Deploy autônomo para produção

> **CATₓ ATIVO** — Ler `.claude/AGENT-PROTOCOL.md` antes de executar.
> Heartbeat: 10/9. Verbo: FAÇO + DELEGO. Convergir antes de cada step.
> Ωobj = deploy completo para produção
> Ωcrit = build success + tests green + smoke pass
> Se step falha → rodar CATₓ sobre o erro antes de prosseguir.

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
