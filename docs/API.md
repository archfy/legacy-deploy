# BrandLegacy Members — API Reference

## Authentication

All protected API routes require a valid Supabase session cookie. The middleware (`proxy.ts`) handles session refresh automatically.

**Auth methods:**
- **Session cookie** — set by Supabase Auth on login (most routes)
- **CRON_SECRET** — `Authorization: Bearer <CRON_SECRET>` header (cron routes only)
- **HMAC** — webhook signature validation (Yampi, Mercado Livre webhooks)
- **OAuth callback** — Google Ads, Meta, ML callbacks use state/code params

**Workspace access:** Most routes require `workspace_id` in the request body or query params. The `verifyWorkspaceAccess()` helper checks that the authenticated user is a member of the workspace (or an admin).

---

## Endpoints

### Admin

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/admin/impersonate` | session | Start impersonating a workspace |
| DELETE | `/api/admin/impersonate` | session | Stop impersonating |

### Agents (Cron)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/agents/overdue` | CRON_SECRET | Send overdue task emails via Anthropic + Resend |
| GET | `/api/cron/sync-metrics` | CRON_SECRET | Sync all active integrations (Meta, Google, Shopify, Yampi) |

### Influencers

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/influencers?workspace_id=` | session | List all influencers |
| POST | `/api/influencers` | session | Create influencer (zod validated) |
| PUT | `/api/influencers` | session | Update influencer (zod validated) |
| DELETE | `/api/influencers` | session | Delete influencer (zod validated) |
| POST | `/api/influencers/create-coupon` | session | Create Yampi coupon for influencer |
| GET | `/api/influencers/ga4-attribution` | session | GA4 UTM attribution data |
| GET | `/api/influencers/orders?workspace_id=` | session | Yampi orders by coupon code |
| GET | `/api/influencers/performance?workspace_id=` | session | Influencer performance metrics |
| GET | `/api/influencers/preview?workspace_id=` | session | Preview coupon revenue |
| GET/POST/PUT | `/api/influencers/renewals` | session | CRUD influencer renewals |
| GET/POST/PUT | `/api/influencers/sequences` | session | CRUD influencer sequences |

### Integrations — Connect/Disconnect

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/integrations/disconnect` | session | Disconnect integration (zod validated) |
| POST | `/api/integrations/shopify/connect` | session | Connect Shopify store (zod validated) |
| POST | `/api/integrations/yampi/connect` | session | Connect Yampi (zod validated, dynamic alias) |
| GET | `/api/integrations/yampi/diagnose?workspace_id=` | session | Debug Yampi status mapping |

### Integrations — Meta Ads

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/integrations/meta/connect` | — | Redirect to Meta OAuth |
| GET | `/api/integrations/meta/callback` | OAuth | Meta OAuth callback |
| POST/GET | `/api/integrations/meta/accounts` | session | Select/list ad accounts |
| POST | `/api/integrations/meta/sync` | session | Sync Meta Ads metrics |

### Integrations — Google Ads / GA4

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/integrations/google-ads/connect` | — | Redirect to Google OAuth |
| GET | `/api/integrations/google-ads/callback` | OAuth | Google OAuth callback |
| POST | `/api/integrations/google-ads/accounts` | session | Select Google Ads account |
| POST | `/api/integrations/google-ads/sync` | session | Sync Google Ads metrics |
| GET | `/api/integrations/ga4/properties` | session | List GA4 properties |
| POST | `/api/integrations/ga4/select-property` | session | Select GA4 property |
| POST | `/api/integrations/ga4/sync` | session | Sync GA4 sessions |

### Integrations — Yampi

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/integrations/yampi/sync` | session | Full Yampi order sync |
| POST | `/api/integrations/yampi/aggregate` | session | Re-aggregate yampi_metrics |
| POST | `/api/integrations/yampi/webhook` | HMAC | Yampi order webhook |

### Integrations — Shopify

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/integrations/shopify/sync` | session | Sync Shopify orders |
| GET | `/api/shopify/analytics` | session | Real-time Shopify analytics |

### Integrations — Mercado Livre

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/integrations/mercadolivre/auth` | — | ML OAuth redirect |
| GET | `/api/integrations/mercadolivre/callback` | OAuth | ML OAuth callback |
| POST | `/api/integrations/mercadolivre/sync` | session | Full ML order sync |
| POST | `/api/integrations/mercadolivre/finance-sync` | session | ML financial operations |
| POST | `/api/integrations/mercadolivre/inventory-sync` | session | ML inventory sync |
| POST | `/api/integrations/mercadolivre/items-sync` | session | ML items catalog sync |
| POST | `/api/integrations/mercadolivre/claims-sync` | session | ML claims/disputes sync |
| POST | `/api/integrations/mercadolivre/backfill-fees` | session | Backfill ML fee breakdown |
| GET | `/api/integrations/mercadolivre/backfill-status` | session | Check backfill progress |
| POST | `/api/integrations/mercadolivre/webhook` | HMAC | ML event webhook |

### Marketplaces

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/marketplaces/consolidated?workspace_id=` | session | Consolidated marketplace metrics |
| POST | `/api/marketplaces/orders` | session | Query marketplace orders |
| GET | `/api/marketplaces/inventory?workspace_id=` | session | ML inventory |
| GET/POST | `/api/marketplaces/manual-costs` | session | ML manual costs CRUD |
| POST | `/api/marketplaces/manual-entry` | session | Manual marketplace entry (zod validated) |
| GET/PUT | `/api/marketplaces/tax-config` | session | Tax config per marketplace |

### Performance & Metrics

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/performance/metrics` | session | Aggregated performance dashboard data |
| POST | `/api/metricas/relatorio` | session | Generate AI metrics report |
| GET | `/api/calculadora?workspace_id=` | session | Load calculator state |
| PATCH | `/api/calculadora` | session | Save calculator state |
| DELETE | `/api/calculadora` | session | Reset calculator |

### Sales Forecast

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/sales-forecast?workspace_id=&year=` | session | Load forecast data |
| POST | `/api/sales-forecast` | session | Upsert forecast cells |
| DELETE | `/api/sales-forecast` | session | Delete forecast row |
| POST | `/api/sales-forecast/import-midia` | session | Import from media plan |

### Social Listening

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET/PUT | `/api/social/config` | session | Social listening config |
| GET | `/api/social/mentions?workspace_id=` | session | List mentions |
| POST | `/api/social/sync` | session | Sync Instagram mentions |
| POST | `/api/social/mentions/{id}/analyze` | session | AI analysis via Anthropic |
| GET | `/api/social/mentions/{id}/media` | session | Fetch mention media |
| PATCH | `/api/social/mentions/{id}/status` | session | Update mention status |

### Team

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/team/invite` | session | Send workspace invite (zod validated) |
| POST | `/api/team/invite/accept` | session | Accept invite |
| POST | `/api/team/invite/resend` | — | Resend invite email |
| PATCH | `/api/team/permissions` | session | Update member permissions |

---

## Input Validation

Routes marked "(zod validated)" use schemas from `lib/api-schemas.ts`. Invalid input returns:

```json
{
  "error": "Validation failed",
  "issues": [
    { "path": "workspace_id", "message": "workspace_id must be a valid UUID" }
  ]
}
```

Status: `422 Unprocessable Entity`

---

## Rate Limiting

All API routes are rate-limited by IP in the middleware:

| Route type | Limit |
|-----------|-------|
| General API | 60 req/min |
| Sync/cron routes | 10 req/min |
| Webhooks | 120 req/min |

Exceeding returns `429 Too Many Requests` with `Retry-After: 60` header.

### Observer Mode (Root Owner Only)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/admin/observer/start` | root owner | Start observer session on a workspace |
| POST | `/api/admin/observer/stop` | root owner | Revoke observer session |
| GET | `/api/admin/observer/context` | root owner | Get active observer context + optional projection |
| GET | `/api/admin/observer/audit` | root owner | Query observer audit log |

**Observer middleware behavior:**
When `observer_session_id` cookie is present, ALL write requests (POST/PUT/PATCH/DELETE) to non-observer routes return `403 observer_read_only_mode`. GET requests pass through normally. Observer management routes (`/api/admin/observer/*`) are exempt.
