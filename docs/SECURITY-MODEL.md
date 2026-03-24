# BrandLegacy Members — Security Model

## 1. Permission Contracts per Route

### Write Routes with Permission Guards

| Route | Permission Required | Enforced By |
|-------|-------------------|-------------|
| `POST/PUT/DELETE /api/influencers` | `midia_analytics.influencers` + `canWrite` | `checkPermission` + `canWrite` |
| `POST /api/influencers/create-coupon` | `midia_analytics.influencers` + `canWrite` | `checkPermission` |
| `POST/PUT /api/influencers/renewals` | `midia_analytics.influencers` + `canWrite` | `checkPermission` |
| `POST/PUT /api/influencers/sequences` | `midia_analytics.influencers` + `canWrite` | `checkPermission` |
| `POST /api/integrations/disconnect` | `canWrite` | `canWrite` |
| `POST/DELETE /api/sales-forecast` | `business_plan.sales_forecast` | `checkPermission` |
| `POST /api/sales-forecast/import-midia` | `business_plan.sales_forecast` | `checkPermission` |
| `PUT /api/marketplaces/tax-config` | `marketplaces` | `checkPermission` |
| `POST /api/marketplaces/manual-entry` | `marketplaces` | `checkPermission` |
| `POST /api/marketplaces/manual-costs` | `marketplaces` | `checkPermission` |
| `PUT /api/social/config` | `canWrite` | `canWrite` |
| `PATCH/DELETE /api/calculadora` | `business_plan.roas_cac_planner` | `checkPermission` |

### Read Routes with Permission Guards

| Route | Permission Required | Notes |
|-------|-------------------|-------|
| `GET /api/influencers` | `midia_analytics.influencers` | Listed data only |
| `GET /api/influencers/performance` | `midia_analytics.influencers` | Via sidebar |
| All other GET routes | `verifyWorkspaceAccess` (membership check) | No granular permission — any workspace member can read |

### Public Routes (No Auth)

| Route | Protection | Notes |
|-------|-----------|-------|
| `POST /api/integrations/yampi/webhook` | HMAC SHA256 | `timingSafeEqual` |
| `POST /api/integrations/mercadolivre/webhook` | HMAC SHA256 | `timingSafeEqual` |
| `GET /api/integrations/meta/connect` | OAuth redirect | No data access |
| `GET /api/integrations/meta/callback` | OAuth callback | Stores tokens |
| `GET /api/integrations/google-ads/connect` | OAuth redirect | No data access |
| `GET /api/integrations/google-ads/callback` | OAuth callback | Stores tokens |
| `GET /api/integrations/mercadolivre/auth` | OAuth redirect | PKCE |
| `GET /api/integrations/mercadolivre/callback` | OAuth callback | Stores tokens |
| Server action: `captureLead` | Rate limit 10/min/IP | Input validated |
| Server action: `createLead` | Rate limit 10/min/IP | Input validated |

### CRON Routes

| Route | Protection | Schedule |
|-------|-----------|----------|
| `GET /api/cron/sync-metrics` | `Bearer CRON_SECRET` | Daily 6am |
| `GET /api/agents/overdue` | `Bearer CRON_SECRET` | Daily 9am |

---

## 2. Super-Admin Model

### Identity

Super-admin is identified by the `SUPER_ADMIN_EMAIL` environment variable (in `lib/super-admin.ts`). If the variable is not set or empty, super-admin functionality is effectively disabled — no one gets super-admin powers.

This is **not** a database role — it's a code-level override that bypasses role checks. The email comparison is case-insensitive and trimmed.

### Capabilities

| Capability | How |
|-----------|-----|
| Access any workspace | `verifyWorkspaceAccess` grants owner-level permissions |
| Manage internal team | `isInternalTeamManager` returns true |
| Assign any internal role | `getAssignableInternalRoles` returns all roles including `admin` |
| Impersonate any workspace | Can set `admin_viewing_workspace_id` cookie |
| Hidden from team lists | `isVisibleInternalProfile` returns false |

### Risk Assessment

- **Single point of failure**: If the `SUPER_ADMIN_EMAIL` account is compromised, attacker has full access to ALL workspaces and ALL data.
- **No temporal limits**: Super-admin powers are permanent — no expiry, no MFA requirement beyond Supabase Auth.
- **No audit trail**: Super-admin actions are not logged differently from normal admin actions.

### Recommendations (not yet implemented)

1. Add MFA enforcement for super-admin email
2. Log all super-admin actions to a separate audit table
3. Rotate the `SUPER_ADMIN_EMAIL` periodically
4. Add IP allowlist for super-admin access

---

## 3. God Mode (Impersonation) Flow

### How It Works

1. Admin visits `/admin/workspaces/[id]` and clicks "Visualizar como mentorado"
2. `POST /api/admin/impersonate` is called with `{ workspace_id }`
3. Server verifies caller is admin (`isAdminLike`)
4. Sets cookie: `admin_viewing_workspace_id = <workspace_id>`
   - `httpOnly: true` (not readable by JavaScript)
   - `sameSite: lax`
   - `maxAge: 4 hours` (auto-expires)
5. Student layout reads cookie → resolves workspace from cookie instead of membership
6. Admin sees the student area as if they were a member of that workspace

### Disengagement

1. Admin clicks "Sair da visualização" → calls `DELETE /api/admin/impersonate`
2. Server deletes the cookie
3. Automatic expiry after 4 hours if not manually cleared

### Security Guards

| Guard | Location | What It Does |
|-------|----------|-------------|
| `isAdminLike` check | `POST /api/admin/impersonate` | Only admins can set the cookie |
| `isAdminLike` check | `app/(student)/layout.tsx` | Only admins' cookies are honored |
| `isAdminLike` check | `lib/resolve-workspace.ts` | Only admins can resolve impersonated workspace |
| `httpOnly: true` | Cookie options | JavaScript cannot read/write the cookie |
| `maxAge: 4h` | Cookie options | Automatic expiry |

### Attack Surface

- **Cookie forgery**: Non-admin sets `admin_viewing_workspace_id` manually → **BLOCKED** (server checks role before honoring)
- **XSS + cookie theft**: `httpOnly: true` → **BLOCKED** (JS cannot access)
- **Stale cookie**: Admin is demoted but cookie persists → **MITIGATED** (server re-checks role on every request)

---

## 4. Admin Client Policy

### What Is It

`createAdminClient()` returns a Supabase client using `SUPABASE_SERVICE_ROLE_KEY`, which **bypasses all Row Level Security (RLS)**.

### Rules

1. **NEVER import `createAdminClient` in client-side code** — it uses the service role key which must never reach the browser.
2. **NEVER call `createAdminClient` at module scope** — always inside a function, to avoid stale connections in serverless cold starts.
3. **ALWAYS verify auth BEFORE using admin client** — the admin client is for data access, not auth bypass.
4. **ALWAYS use `auth.workspaceId`** (from `verifyWorkspaceAccess`) in queries, not user-supplied `workspace_id` — prevents cross-workspace access via body manipulation.

### Where It's Used

- All API routes (62 routes) — via `createAdminClient()` inside handlers
- Server actions in `app/actions/` — for admin operations
- CRON routes — for cross-workspace data sync
- Webhook routes — for processing external events

### Where It Must NOT Be Used

- `lib/supabase/client.ts` — browser client (uses anon key)
- `lib/supabase/server.ts` — server component client (uses anon key + cookies)
- Any `'use client'` component

---

## 5. Integration Risk Map

| Integration | Auth Method | Token Storage | Risk Level | Key Risks |
|-------------|-----------|---------------|-----------|-----------|
| **Meta Ads** | OAuth 2.0 | `workspace_integrations.access_token` + `refresh_token` | 🟡 MEDIUM | Token theft → ad account access; refresh token = long-lived |
| **Google Ads** | OAuth 2.0 | `workspace_integrations.access_token` + `refresh_token` | 🟡 MEDIUM | Same as Meta; GAQL injection mitigated with date validation |
| **GA4** | OAuth 2.0 (shared with Google Ads) | Same row as Google Ads | 🟢 LOW | Read-only access to analytics data |
| **Yampi** | Static token (env var) | `YAMPI_TOKEN` + `YAMPI_SECRET_KEY` in env | 🟡 MEDIUM | Single token shared across platform; alias per workspace in `account_id` |
| **Shopify** | Per-store access token | `workspace_integrations.access_token` | 🟢 LOW | Token only grants access to the connected store |
| **Mercado Livre** | OAuth 2.0 | `workspace_integrations.access_token` + `refresh_token` | 🔴 HIGH | Financial data access; order manipulation; HMAC webhook protects inbound |
| **Resend** | API key (env var) | `RESEND_API_KEY` | 🟢 LOW | Email sending only; abuse = spam |
| **Anthropic** | API key (env var) | `ANTHROPIC_API_KEY` | 🟢 LOW | AI inference only; abuse = credit consumption |

### Token Lifecycle

1. **Connect**: OAuth flow stores `access_token` + `refresh_token` in `workspace_integrations`
2. **Sync**: Token is read, used, and if expired, refreshed (Google/Meta have refresh logic)
3. **Disconnect**: Row is deleted from `workspace_integrations` + associated metrics are purged
4. **Rotation**: OAuth tokens refresh automatically; env-based tokens (Yampi, Resend, Anthropic) require manual rotation

### Data Exposure per Integration

| Integration | Data Accessed | Stored Locally | Sensitive? |
|-------------|-------------|----------------|-----------|
| Meta Ads | Ad campaigns, spend, impressions, conversions | `ads_metrics` | Financial (spend) |
| Google Ads | Same as Meta | `ads_metrics` | Financial (spend) |
| GA4 | Sessions, traffic sources | `ga4_metrics` | Analytics only |
| Yampi | Orders, revenue, items, payment method, coupon, state | `yampi_orders`, `yampi_metrics` | Financial + PII (state) |
| Shopify | Orders, products, sessions | `ecommerce_metrics` | Financial |
| Mercado Livre | Orders, items, fees, inventory, claims, financial ops | `ml_orders`, `ml_inventory`, `ml_claims`, `ml_finance_operations` | Financial + PII (buyer) |

### Webhook Security

| Webhook | Validation | Replay Protection |
|---------|-----------|-------------------|
| Yampi | HMAC SHA256 (`timingSafeEqual`) | None (upsert by order_id) |
| Mercado Livre | HMAC SHA256 (`timingSafeEqual`) | None (upsert by order_id) |

### Recommendations (not yet implemented)

1. Encrypt `access_token` and `refresh_token` at rest in `workspace_integrations` (currently plaintext in DB)
2. Add webhook replay protection via `X-Request-ID` deduplication
3. Add token rotation reminders for env-based secrets
4. Add per-integration sync failure alerting via Sentry

---

## 6. Sovereign Observer Mode

### Contract

The root owner can observe any workspace in read-only mode via `observer_sessions`. This replaces the impersonation flow for audit purposes.

**Invariants:**
- Root owner is NEVER added to `workspace_members` during observation
- All write operations return `403 observer_read_only_mode` — enforced server-side in middleware
- Tenant cannot see the observer in any member list, presence indicator, or notification
- Every route access and blocked mutation is logged to `observer_audit_log` (internal only, invisible to tenant)
- Sessions auto-expire after 4 hours; can be manually revoked

**Observer vs Impersonation:**

| | Impersonation (legacy) | Observer Mode |
|--|----------------------|---------------|
| Identity | Admin cookie, reads as admin | Root owner identity preserved |
| Membership | None, but cookie-based | None — separate `observer_sessions` table |
| Write access | Full (admin level) | Blocked — 403 on all mutations |
| Tenant visibility | Invisible (server-side check) | Invisible (RLS + separate table) |
| Audit | None | Full audit trail in `observer_audit_log` |
| Cookie | `admin_viewing_workspace_id` | `observer_session_id` + `observer_target_workspace_id` |

See `docs/OBSERVER-MODE.md` for full contract.
