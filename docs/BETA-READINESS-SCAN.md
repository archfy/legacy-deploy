# BETA-READINESS-SCAN.md

> Scan transversal de readiness para beta — executado em 2026-03-24.
> 149 test suites, 2751+ tests, 94 routes, 47 migrations.

---

## Resumo executivo

O sistema BrandLegacy Integrations foi inspecionado transversalmente nos 9 domínios obrigatórios. **Zero P0 (blockers) foram encontrados.** O sistema está em condição de beta com mitigações mínimas documentadas abaixo.

---

## 1. Acesso, sessão e multi-tenant

**Inspecionado:** `proxy.ts` (middleware), `lib/api-auth.ts`, `lib/supabase/`, `lib/permissions.ts`

**Resultado:** VERDE

| Check | Status |
|---|---|
| Middleware protege todas rotas PROTECTED_PREFIXES | ✅ 17 prefixos cobertos |
| `verifyWorkspaceAccess` em todas rotas de dados | ✅ 72/94 rotas (22 isentas: admin/cron/callback/webhook/team) |
| `checkPermission` em rotas de domínio | ✅ Validado em F4 (41 rotas) |
| Cron jobs protegidos por `CRON_SECRET` | ✅ 3/3 crons + agents/overdue |
| Team routes usam `createClient()` (sessão do usuário) | ✅ Auth via Supabase session, não admin |
| Admin routes restritas a super-admin | ✅ `isSuperAdminEmail` validado |
| RLS policies no banco | ✅ 36 policies nas migrations |

**Rotas sem `verifyWorkspaceAccess` (22):** Todas são legitimamente isentas — admin (5), cron (3), OAuth callbacks (5), webhooks (3), team/invite (4), connect flows (2).

**Gaps:** Nenhum.

---

## 2. Superfícies secundárias e bordas de navegação

**Inspecionado:** Layouts, error pages, loading states, empty states, first-run UX

**Resultado:** VERDE

| Check | Status |
|---|---|
| Error boundaries existem | ✅ 4 `error.tsx` (root, student, interno, admin) + `global-error.tsx` |
| Loading states existem | ✅ 10 `loading.tsx` nos grupos principais |
| `not-found.tsx` existe | ✅ Root level |
| Empty states com mensagem | ✅ 98 ocorrências de "Nenhum/vazio/empty" em .tsx |
| Todas páginas principais existem | ✅ login, dashboard, performance, metricas, influencers, integracoes, social, creators, pipeline, admin |

**Gaps:** Nenhum P0/P1.

---

## 3. Jobs, cron e automações internas

**Inspecionado:** `app/api/cron/`, `app/api/agents/`, `vercel.json`

**Resultado:** VERDE com mitigação

| Check | Status |
|---|---|
| `cron/sync-metrics` — auth + observability | ✅ |
| `cron/cleanup` — auth + observability | ✅ |
| `cron/social-sync` — auth | ✅ CORRIGIDO neste scan (`if (cronSecret &&` → `if (!cronSecret \|\|`) |
| `agents/overdue` — auth | ✅ |
| `vercel.json` crons configurados | ⚠ P2: `social-sync` não está no vercel.json |
| Timeout Anthropic SDK | ✅ CORRIGIDO em F20 (180s timeout) |

**P1 corrigido:** `cron/social-sync` auth pattern fraco → fortalecido para match exato com outros crons.

**P2:** `social-sync` precisa ser adicionado ao `vercel.json` quando o módulo Social for ativado em produção.

---

## 4. Banco, migrations e seeds

**Inspecionado:** `supabase/migrations/` (47 files), `supabase/seed.sql`

**Resultado:** VERDE

| Check | Status |
|---|---|
| Migrations ordenadas cronologicamente | ✅ 20260318–20260323 |
| Última migration: `mutation_receipts` | ✅ Idempotência server-side |
| Seed existe | ✅ `supabase/seed.sql` |
| `.env.example` com seeds de preview | ✅ Admin, workspace, super-admin |
| Tabelas tipadas em `app-database.ts` | ✅ 37 tabelas + `mutation_receipts` + `sales_forecast` |

**Gaps:** Nenhum.

---

## 5. Env vars, segredos e configuração

**Inspecionado:** `.env.example`, `lib/env.ts` (Zod schema), código-fonte

**Resultado:** VERDE

| Check | Status |
|---|---|
| `.env.example` completo | ✅ Core + optional providers |
| `lib/env.ts` Zod schema valida startup | ✅ 5 required + 15 optional |
| Zero segredos hardcoded | ✅ Todos `Bearer` são dinâmicos de `accessToken` |
| `process.env.X!` bypass | ✅ Apenas 2 em `supabase/client.ts` (NEXT_PUBLIC — legítimo) |
| Providers opcionais degradam | ✅ ANTHROPIC, RESEND, Meta, Google, Yampi, ML, TikTok |

**Gaps:** Nenhum.

---

## 6. Integrações e readiness transversal

**Inspecionado:** Todas integrações (Meta, Google Ads, GA4, Shopify, Yampi, Mercado Livre, Anthropic, TikTok)

**Resultado:** VERDE

| Check | Status |
|---|---|
| Dependency readiness model | ✅ `lib/performance/dependencies.ts` + `lib/influencers/dependencies.ts` |
| Flow snapshots por operação | ✅ 7 flows (dashboard, ga4, report, coupon, orders, performance, attribution) |
| DegradationBanner com labels por provider | ✅ 9 dependency label sets + shared fallback |
| Token refresh com timeout | ✅ `lib/integrations/token-refresh.ts` (F7) |
| Mutation receipts server-side | ✅ `mutation_receipts` table + 5 rotas wired |
| Integrações ausentes degradam com clareza | ✅ `not_configured` / `unauthorized` / `unavailable` states |

**Gaps:** Nenhum.

---

## 7. Observabilidade, logs e alertas

**Inspecionado:** Todos domain loggers, Sentry, routes observability

**Resultado:** VERDE

| Check | Status |
|---|---|
| 94/94 rotas com observability | ✅ Zero rotas sem log (F12) |
| 0 `console.log/error` em rotas | ✅ (F8) |
| `console.error` em libs | ✅ CORRIGIDO neste scan: attribution, coupons, ml-token, webhook-dedup |
| Sentry error boundaries | ✅ 5 error pages com Sentry |
| Mutation observability | ✅ 19 eventos (PERF_MUTATION + INF_MUTATION) |
| Error taxonomy por domínio | ✅ 6 domínios com códigos estruturados |

**P2 residual:** `lib/instagram-graph.ts` tem 1 `console.warn` para rate limit — aceito como P2.

**Gaps pós-beta:**
- Correlation IDs não implementados (P2)
- Health check endpoint `/api/health` não existe (P2)
- Alertas de 5xx dependem do Sentry, sem alerting custom (P2)

---

## 8. Prova E2E / smoke dos fluxos críticos

**Inspecionado:** 149 test suites, 2751 tests, cobertura por bloco

| Fluxo | Test suites | Status |
|---|---|---|
| Performance (goals, metrics, periods, dashboard) | 12 | ✅ |
| Influencers (CRUD, coupon, renewals, sequences, tiers) | 15 | ✅ |
| Integrations (errors, taxonomy, token, cron, degradation) | 18 | ✅ |
| Social listening (config, scan, mentions, alerts, watchlists) | 8 | ✅ |
| Creators (CRUD, health, briefs, matches, calibration) | 8 | ✅ |
| Pipeline (boards, cards, stages, linking, validation) | 6 | ✅ |
| Observer (session, audit, permissions, mutation-block, validate) | 6 | ✅ |
| Mutation/idempotency (state, envelope, routes, double-submit, server-side) | 8 | ✅ |
| Cross-cutting (env, permissions, input validation, flow gating, error taxonomy) | 12 | ✅ |

**Gaps:** Nenhum P0/P1. E2E browser-level testing (Playwright/Cypress) é P2 pós-beta.

---

## 9. UX de erro / empty / degraded / first-run

**Inspecionado:** DegradationBanner, flow gating, empty states, error pages

**Resultado:** VERDE

| Check | Status |
|---|---|
| DegradationBanner cobre 9 dependencies | ✅ + `SHARED_DEPENDENCY_LABELS` como fallback |
| Empty legítimo ≠ erro | ✅ Mensagens distintas em todas superfícies principais |
| Botões bloqueados explicam motivo | ✅ `canSave`, `canProceed`, toasts |
| Report fallback sinalizado | ✅ "Modo quantitativo — IA indisponível" |
| First-run sem integração | ✅ "Plataforma não conectada" + link para conectar |
| Error boundaries capturam crash | ✅ 4 error pages + global |

**Gaps:** Nenhum P0/P1.

---

## Inventário consolidado de gaps

### P0 — Bloqueia beta

**ZERO P0 encontrados.**

### P1 — Corrigir antes de usuários reais

| # | Gap | Status |
|---|---|---|
| 1 | `cron/social-sync` auth pattern fraco (`if (cronSecret &&` em vez de `if (!cronSecret \|\|`) | ✅ **CORRIGIDO** neste scan |
| 2 | `console.error` em 4 libs (`attribution.ts`, `coupons.ts`, `ml-token.ts`, `webhook-dedup.ts`) fora do pipeline de observability | ✅ **CORRIGIDO** neste scan |

### P2 — Backlog pós-beta

| # | Gap | Severidade |
|---|---|---|
| 1 | `cron/social-sync` não está no `vercel.json` — precisa ser adicionado quando Social for ativado | LOW |
| 2 | 1 `console.warn` em `lib/instagram-graph.ts` (rate limit) | LOW |
| 3 | Sem health check endpoint `/api/health` | LOW |
| 4 | Sem correlation IDs no pipeline de observability | LOW |
| 5 | Sem E2E browser testing (Playwright/Cypress) | LOW |
| 6 | Sem alerting customizado (depende do Sentry) | LOW |

---

## Decisão de readiness

### ✅ BETA POSSÍVEL

O sistema não tem P0 blockers. Os 2 P1 encontrados foram corrigidos durante o scan. Os 6 P2 restantes são melhorias operacionais que não impedem beta funcional.

**Condições para deploy:**
1. Migrations aplicadas na ordem (v01–v44 + mutation_receipts)
2. `.env` preenchido com variáveis required (5) + providers desejados
3. `CRON_SECRET` definido e configurado no Vercel
4. Sentry DSN configurado para error tracking em produção

**Mitigações ativas no sistema:**
- Dependency readiness model degrada integrações ausentes sem crash
- Mutation receipts previnem double-submit server-side
- DegradationBanner informa estado de cada provider
- Token refresh com timeout 180s + fallback paths
- Error taxonomy estruturada em 6 domínios
- 149 suites / 2751 tests passando, 0 warnings, 0 TS errors
