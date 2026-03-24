# BrandLegacy Members — Architecture

## Stack

- **Framework:** Next.js 16 (App Router, React 19, React Compiler)
- **Database:** Supabase (PostgreSQL + Auth + RLS)
- **Styling:** Tailwind CSS 4
- **AI:** Anthropic Claude (agent emails, social analysis, metrics reports)
- **Email:** Resend
- **Charts:** Recharts
- **Monitoring:** Sentry (client + server + edge)
- **Tests:** Vitest + Testing Library
- **Deploy:** Vercel (standalone output + Docker)

## Project Structure

```
app/
├── (auth)/           # Login, signup (public layout)
├── (student)/        # Main SaaS area (auth required)
│   ├── dashboard/
│   ├── academy/
│   ├── performance/
│   ├── metricas/
│   ├── ferramentas/  # Business plan tools
│   ├── marketplaces/
│   ├── integracoes/
│   ├── team/
│   └── workspace/
├── (interno)/        # Internal team area (cx, mentor, financial)
├── (public)/         # Public pages (privacy)
├── admin/            # Super-admin panel
├── aulas/            # Public lesson landing pages
├── forms/            # Public lead capture forms
└── api/              # 94 API routes
    ├── admin/
    ├── agents/
    ├── calculadora/
    ├── cron/
    ├── influencers/
    ├── integrations/  # Meta, Google, Yampi, Shopify, ML
    ├── marketplaces/
    ├── metricas/
    ├── performance/
    ├── sales-forecast/
    ├── shopify/
    ├── social/
    └── team/

lib/
├── api-auth.ts       # verifyWorkspaceAccess() helper
├── api-schemas.ts    # Zod schemas + parseBody()
├── env.ts            # Environment validation
├── permissions.ts    # RBAC system (4 roles)
├── rate-limit.ts     # In-memory rate limiter
├── super-admin.ts    # Super-admin logic
├── supabase/         # Client wrappers
│   ├── admin.ts      # createAdminClient() (service role)
│   ├── client.ts     # Browser client
│   ├── config.ts     # URL/key resolution (env validated)
│   └── server.ts     # Server component client
├── types/
│   ├── database.ts   # Supabase-generated types
│   └── app-database.ts  # Extension types
└── utils/
    ├── media-plan-calc.ts
    └── financial-plan-calc.ts

__tests__/lib/         # 57 unit tests + 75 integration tests
```

## Auth Flow

1. **Middleware** (`proxy.ts`) runs on every request
2. Refreshes Supabase session via `getUser()` (not `getSession()`)
3. Protected routes redirect to `/login?next=...` if unauthenticated
4. Auth routes redirect to `/dashboard` if already authenticated
5. API routes get rate-limited by IP, then pass through to route handlers
6. Route handlers use `verifyWorkspaceAccess()` to check membership + admin fallback

## Role System

**Profile roles** (global): `student`, `admin`, `cx`, `financial`, `mentor`

**Workspace roles** (per-workspace): `owner`, `manager`, `collaborator`, `mentee`

**Permissions** are resolved via `resolvePermissions(role, customOverrides)` which deep-merges default role permissions with any per-member custom overrides stored in `workspace_members.permissions`.

**Super-admin** (`super@xp.com`) bypasses all checks and can access all workspaces.

## Database

PostgreSQL via Supabase with 38+ migrations. Key tables:

- `profiles` — user accounts
- `workspaces` — multi-tenant workspaces
- `workspace_members` — user↔workspace membership + role + permissions
- `workspace_integrations` — OAuth tokens for Meta, Google, Yampi, Shopify, ML
- `ads_metrics` / `ecommerce_metrics` — synced platform data
- `yampi_orders` / `yampi_metrics` — Yampi order data + aggregates
- `ml_orders` / `ml_inventory` / `ml_claims` — Mercado Livre data
- `influencers` / `influencer_sequences` / `influencer_renewals` — influencer management
- `media_plan_metrics` / `sales_forecast` — business planning data
- `kanban_*` — workflow kanban boards
- `social_mentions` — social listening data

**RLS:** 53 policies enforce workspace isolation at the database level. All workspace-scoped tables have three policy types: member read, admin read, service_role full access.

## Integration Architecture

Each integration (Meta, Google, Yampi, Shopify, ML) follows the same pattern:

1. **Connect** — OAuth flow or token validation → save to `workspace_integrations`
2. **Sync** — Pull data from external API → upsert to local tables
3. **Cron** — Daily sync via `/api/cron/sync-metrics` (Vercel cron, 6am)
4. **Webhook** — Real-time updates (Yampi, ML) with HMAC validation

Yampi alias is stored per-workspace in `workspace_integrations.account_id` for multi-tenant support.

## Observability

- **Sentry** — client + server + edge error tracking, session replays
- **Error boundaries** — 5 levels (global-error, app, student, admin, interno)
- **Rate limiting** — IP-based in middleware (60/10/120 req/min by route type)
- **Env validation** — fail-fast on startup if required vars are missing

## Sovereign Observer Mode

The observer mode allows the root owner (`super@xp.com`) to observe any workspace in read-only without membership.

**Key files:**
- `lib/observer/` — 8 modules (session, permissions, context, audit, query, guard, validate, index)
- `app/api/admin/observer/` — 4 routes (start, stop, context, audit)
- `app/admin/workspaces/ObserverButton.tsx` — admin UI entrypoint
- `app/(student)/ObserverBanner.tsx` — read-only banner
- `supabase/migration_v36_observer_mode.sql` — observer_sessions + observer_audit_log
- `proxy.ts` — mutation blocking via observer cookie
- `lib/observer/validate.ts` — `__VALIDATE_OBSERVER_MODE__()` self-validation

**Data flow:**
1. Root owner clicks "Modo Observador" → POST `/api/admin/observer/start`
2. Session created in `observer_sessions` + cookie set
3. Middleware detects cookie → blocks writes, allows reads
4. Every request emits to `observer_audit_log`
5. Root owner clicks "Sair" → POST `/api/admin/observer/stop`
6. Session revoked + cookies cleared
