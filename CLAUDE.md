# BrandLegacy Members — Claude Code Instructions

## Identity

**Project:** BrandLegacy Members — SaaS multi-tenant para gestão de marcas, influenciadores, marketplaces e social listening.
**Stack:** Next.js 16 (App Router, React 19, React Compiler) · Supabase (PostgreSQL + Auth + RLS) · Tailwind CSS 4 · Vitest · Sentry · Vercel
**Language:** TypeScript strict. Zero `any` em código novo. Warnings permitidos em código legado.
**Node:** 20+ obrigatório.

## Motor — CATₓ Intent Engine v10.1.1

**Todo agente Claude Code operando neste projeto DEVE operar sob o protocolo CATₓ.**

O motor é um detector formal de intenção com convergência por ponto fixo.
Antes de executar qualquer tarefa, o agente:

1. **BOOT:** resolve f(x) = 1 + x/10 → heartbeat = 10/9
2. **PARSE:** extrai a tarefa nas 13 famílias (Ωobj, Ωin, Ωout, Ωcon, Ωcrit, Ωctx, Ωedge, Ωpri, Ωtemp, Ωaud, Ωscope, Ωref, Ωres)
3. **CONVERGÊNCIA:** verifica Cₛ ∧ Cₘ ∧ Cₒ ∧ Cᵈ = 1 antes de executar
4. **EXECUÇÃO:** cada step como sub-intent, falha → repair CATₓ sobre o erro
5. **REPORT:** documento de intenção com famílias convergidas + gaps resolvidos

**Arquivos do motor:**
- `.claude/skills/catx-intent-engine.md` — Skill completa (§0–§8, Ring 0-1, 46 invariantes)
- `.claude/AGENT-PROTOCOL.md` — Protocolo de gatilho ativo (obrigatório para todos commands)

**Regras invioláveis do motor:**
- R1: toda decisão rastreável ao input literal do usuário
- R7: NÃO narrar que está rodando CATₓ — apenas PROCESSAR. ATENÇÃO: "processar" = EXECUTAR boot + parse + famílias + convergência + output. NÃO significa "ficar quieto". O output do motor (famílias, gaps, perguntas, documento de intenção) É obrigatório. R7 proíbe EXPLICAR o axioma ("o CATₓ é um sistema que..."), NÃO proíbe MOSTRAR o resultado da execução.
- R8: toda avaliação de qualidade usa fórmula de coerência §0.5
- R9: linguagem emocional sobre output técnico → AUTO-HALT
- INV-15: máx 5 perguntas por turno
- INV-44: nunca auto-confirmar required sem evidência

**Anti-colapso:** Se o agente ler R7 e concluir que deve "ficar quieto e esperar instrução", a leitura está ERRADA. O motor NUNCA espera. Se o input tem tarefa → processar. Se o input é vazio → gerar gaps α-req e PERGUNTAR (§0.6 caso especial).

## Project Layout

```
app/                    # Next.js App Router
├── (auth)/             # Login, cadastro (public)
├── (student)/          # SaaS principal (auth required)
├── (interno)/          # Área interna (cx, mentor, financial)
├── (public)/           # Páginas públicas
├── admin/              # Super-admin panel
├── api/                # ~94 API routes
├── actions/            # Server Actions
├── aulas/              # Landing pages de aulas
└── forms/              # Formulários de captação

lib/                    # Lógica de negócio
├── env.ts              # Validação de env vars (Zod, fail-fast)
├── api-auth.ts         # verifyWorkspaceAccess()
├── permissions.ts      # RBAC (4 roles)
├── rate-limit.ts       # Rate limiter in-memory
├── supabase/           # Clients (admin, client, server, config)
├── integrations/       # Meta, Google, Yampi, Shopify, ML
├── performance/        # Métricas de performance
├── social-listening/   # Social listening engine
├── influencers/        # Gestão de influenciadores
├── creators/           # Gestão de criadores
├── pipeline/           # Pipeline kanban
├── marketplaces/       # Yampi, ML, Shopify
├── observer/           # Modo observador (read-only)
├── hooks/              # React hooks
├── types/              # TypeScript types
└── utils/              # Utilitários

components/             # React components por domínio
__tests__/              # 149 testes (unit + integration)
supabase/               # Migrations (v2 a v41) + config
scripts/                # Automação (preview, deploy, CI)
docs/                   # Contratos, arquitetura, segurança
```

## Critical Rules

1. **NUNCA editar `lib/env.ts` sem validar schema Zod** — app crasha em startup se env estiver errada.
2. **NUNCA editar migrations já aplicadas** — criar nova migration `migration_vN+1_*.sql`.
3. **NUNCA commitar `.env.local`, `.env.docker`, `node_modules`, `.next`**.
4. **NUNCA bypassar RLS** — toda query workspace-scoped DEVE passar por `verifyWorkspaceAccess()`.
5. **Alias `@/`** resolve para root do projeto (tsconfig paths).
6. **Imports:** sempre `@/lib/...`, `@/components/...`, `@/app/...`.
7. **Testes:** rodar `npm test` antes de qualquer commit. Zero failures permitidas.
8. **Types:** `@/lib/types/database.ts` é gerado pelo Supabase. Extensões em `app-database.ts`.

## Environment Variables

### Required (app crasha sem elas)
- `NEXT_PUBLIC_SUPABASE_URL` — URL do Supabase
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Anon key
- `SUPABASE_SERVICE_ROLE_KEY` — Service role key
- `NEXT_PUBLIC_APP_URL` — URL da aplicação
- `CRON_SECRET` — Secret para cron jobs

### Optional (funcionalidade degrada gracefully)
- `ANTHROPIC_API_KEY` — AI features
- `RESEND_API_KEY` — Transactional emails
- `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET` — Meta Ads
- `GOOGLE_ADS_*` — Google integrations
- `YAMPI_*` — Yampi e-commerce
- `MERCADOLIVRE_*` — Mercado Livre
- `TIKTOK_*` — TikTok integration
- `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_*` — Error monitoring
- `UPSTASH_REDIS_*` — Rate limiting (Redis)
- `TOKEN_ENCRYPTION_KEY` — AES-256-GCM para tokens OAuth
- `SUPER_ADMIN_EMAIL` — Email do super admin

## Testing

```bash
npm test                # Rodar todos os testes (vitest run)
npm run test:watch      # Watch mode
npm test -- --reporter=verbose  # Output detalhado
```

- **Unit tests:** `__tests__/lib/` — lógica pura, sem DB
- **Integration tests:** `__tests__/integration/` — fluxos completos com mocks
- **Component tests:** `__tests__/components/` — React Testing Library
- **Provider tests:** `__tests__/providers/` — Instagram, etc.
- **Helpers:** `__tests__/helpers/` — mock-supabase, stateful-db

## Build & Deploy

### Local Preview (Docker + Supabase local)
```bash
npm run local:preview:up    # Sobe tudo (Supabase + Next.js + Docker)
npm run local:preview:down  # Para tudo
```

### Production Build
```bash
npm run build               # Next.js standalone build
npm run typecheck            # TSC sem emit
npm run lint                 # ESLint
```

### Deploy Vercel (produção)
```bash
# Via Vercel CLI
vercel --prod

# Ou via Git push (CI/CD automático se configurado)
git push origin main
```

### Deploy Docker (self-hosted)
```bash
npm run build
docker build -t brandlegacy .
docker compose up -d
```

## Cron Jobs (Vercel)
- `/api/agents/overdue` — 09:00 UTC diário
- `/api/cron/sync-metrics` — 06:00 UTC diário
- `/api/cron/cleanup` — 03:00 UTC diário

## Auth Flow
1. Middleware (`proxy.ts`) → refresh session via `getUser()`
2. Protected routes → redirect `/login?next=...`
3. API routes → rate limit → `verifyWorkspaceAccess()`
4. Super-admin → bypass all checks

## Conventions
- **Commits:** conventional commits (`feat:`, `fix:`, `chore:`, `docs:`)
- **Branch:** `feat/*`, `fix/*`, `chore/*` → PR para `main`
- **Files:** kebab-case para arquivos, PascalCase para componentes React
- **API routes:** `app/api/[domain]/[action]/route.ts`
- **Error handling:** sempre retornar `NextResponse.json()` com status code adequado
- **Logging:** `console.error()` para erros, nada em produção para info/debug

## Contracts (docs/)
- `ARCHITECTURE.md` — Visão geral do sistema
- `SECURITY-MODEL.md` — Modelo de segurança e RLS
- `PERFORMANCE-CONTRACT.md` — Contrato de performance
- `INTEGRATIONS-CONTRACT.md` — Contrato de integrações
- `SOCIAL-LISTENING-CONTRACT.md` — Contrato de social listening
- `MARKETPLACES-CONTRACT.md` — Contrato de marketplaces
- `CREATORS-CONTRACT.md` — Contrato de criadores
- `PIPELINE-CONTRACT.md` — Contrato de pipeline
- `OBSERVER-MODE.md` — Modo observador
- `API.md` — Documentação da API
- `BETA-READINESS-SCAN.md` — Scan de prontidão beta

## CATₓ Motor (`.claude/`)
- `skills/catx-intent-engine.md` — Skill completa v10.1.1 (§0–§8)
- `AGENT-PROTOCOL.md` — Protocolo de gatilho ativo para todos os agentes