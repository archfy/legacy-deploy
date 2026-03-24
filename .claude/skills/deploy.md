# Skill: Deploy

## Targets

### Vercel (produção — default)
- Deploy via `vercel --prod` ou Git push para `main`
- `output: 'standalone'` no next.config.ts
- Cron jobs configurados em `vercel.json`
- Env vars configuradas no dashboard Vercel
- Sentry source maps uploaded automaticamente

### Docker (self-hosted)
- `Dockerfile` — imagem runtime Alpine com Node 20
- `docker-compose.yml` — serviço único com health check
- `.env.docker` — gerado pelo `local-preview.mjs`
- Health check: `fetch('http://127.0.0.1:3000/login')`
- Restart: `unless-stopped`

## Pipeline de Deploy

```
typecheck → lint → test → build → deploy → smoke-test
```

Cada step é fail-fast. Se falhar, pipeline para.

## Scripts disponíveis

| Script | Descrição |
|--------|-----------|
| `scripts/deploy/deploy-vercel.mjs` | Deploy completo Vercel |
| `scripts/deploy/deploy-docker.mjs` | Deploy completo Docker |
| `scripts/deploy/smoke-test.mjs` | Smoke tests pós-deploy |
| `scripts/ci/ci-pipeline.mjs` | CI pipeline (typecheck+lint+test+build) |
| `scripts/local-preview.mjs` | Setup local completo |

## Cron Jobs (Vercel)
Configurados em `vercel.json`:
- `/api/agents/overdue` — 09:00 UTC (notificações de atraso)
- `/api/cron/sync-metrics` — 06:00 UTC (sync de métricas)
- `/api/cron/cleanup` — 03:00 UTC (limpeza de dados expirados)

Todos protegidos por `CRON_SECRET` header.

## Env Vars Obrigatórias para Deploy
1. `NEXT_PUBLIC_SUPABASE_URL`
2. `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. `SUPABASE_SERVICE_ROLE_KEY`
4. `NEXT_PUBLIC_APP_URL`
5. `CRON_SECRET`

Sem essas, o app crasha em startup (`lib/env.ts` fail-fast).

## Rollback
- **Vercel:** rollback via dashboard ou `vercel rollback`
- **Docker:** `docker compose down && docker compose up -d` com imagem anterior
