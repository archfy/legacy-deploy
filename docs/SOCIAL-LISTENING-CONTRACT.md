# Social Listening — Contract

## Domain

### Subdomains
- **Watchlists**: monitoring configurations (keywords, creators, brands)
- **Mentions**: detected social signals (keyword matches, brand mentions, hashtags)
- **Alerts**: operational incidents triggered by configurable rules
- **Sentiment**: 2-tier analysis (AI + heuristic)
- **Contracts**: enums, entities, DTOs, Zod schemas — shared by all layers

### Lifecycle
```
watchlist → [keywords + creators configured]
         → ingestion scans posts against watchlists
         → mention created (keyword/brand/creator/hashtag match)
         → sentiment analyzed (heuristic or AI)
         → alert rules evaluated
         → alert triggered if threshold met
         → user reviews alert → mark read / dismiss
```

### Status Model
| Entity | Statuses |
|--------|---------|
| Watchlist | active → paused → archived |
| Mention | new → reviewed → archived |
| Alert | unread → read → dismissed |
| AlertRule | active / inactive (toggle) |

## Capabilities

### Obrigatórias (Sprint 1)

| Capability | Descrição | Rota | Método |
|-----------|-----------|------|--------|
| `watchlist_crud` | Criar, listar, editar, arquivar watchlists por workspace | `/api/social/watchlists`, `/api/social/watchlists/[id]` | GET, POST, PATCH, DELETE |
| `keyword_crud` | Adicionar, listar, remover keywords dentro de watchlist | `/api/social/watchlists/[id]/keywords` | GET, POST, DELETE |
| `watch_creator_crud` | Adicionar, listar, remover creators monitorados | `/api/social/watchlists/[id]/creators` | GET, POST, DELETE |
| `mentions_list` | Listar mentions por workspace com filtros (type, sentiment, status, pagination) | `/api/social/mentions` | GET |
| `mentions_stats` | Agregações de mentions por tipo, sentimento e período | `/api/social/mentions/stats` | GET |
| `alerts_list` | Listar alerts com unread count, filtro por severity/status | `/api/social/alerts` | GET |
| `alert_resolution` | Marcar alert como lido, marcar todos como lidos, dispensar alert | `/api/social/alerts` | POST (actions) |
| `alert_rules_crud` | Criar, listar, ativar/desativar, remover regras de alerta | `/api/social/alerts/rules` | GET, POST, PATCH |

### Planejadas (Ondas futuras)

| Capability | Onda | Descrição |
|-----------|------|-----------|
| `mention_scan` | Onda 2 | Scan automático de posts contra watchlists |
| `comment_ingest` | Onda 2 | Ingestão de comentários com sentiment |
| `delta_sync` | Onda 2 | Sync incremental via cron |
| `creator_health` | Onda 3 | Health scores por creator |
| `campaign_matching` | Onda 3 | Matching creator↔brief |
| `sentiment_ai` | Onda 2/3 | Sentiment via Claude API (já implementado, falta wiring com scan) |

## Outputs do Bloco

| Output | Descrição | Consumido por |
|--------|-----------|--------------|
| Lista de watchlists enriquecida | Watchlists com keyword_count, creator_count, keywords preview | UI `/social/watchlists` |
| Lista de mentions paginada | Mentions filtráveis por type/sentiment/status com total count | UI `/social/mentions` |
| Stats de mentions agregadas | Total, by_type, by_sentiment para um período | UI `/social/mentions` (KPIs) |
| Lista de alerts com unread | Alerts ordenados por data, com severity e unread badge | UI `/social/alerts` |
| Lista de alert rules | Rules configuráveis com toggle e delete | UI `/social/alerts` (config) |
| Watchlist detail | Watchlist com todos keywords e creators | UI `/social/watchlists/[id]` |

## Entry Points Formais

### API (11 endpoints)

| Entry Point | Método(s) | Auth |
|------------|-----------|------|
| `/api/social/watchlists` | GET, POST, PATCH | `verifyWorkspaceAccess` |
| `/api/social/watchlists/[id]` | GET, PATCH, DELETE | `verifyWorkspaceAccess` |
| `/api/social/watchlists/[id]/keywords` | GET, POST, DELETE | `verifyWorkspaceAccess` |
| `/api/social/watchlists/[id]/creators` | GET, POST, DELETE | `verifyWorkspaceAccess` |
| `/api/social/mentions` | GET | `verifyWorkspaceAccess` |
| `/api/social/mentions/stats` | GET | `verifyWorkspaceAccess` |
| `/api/social/alerts` | GET, POST | `verifyWorkspaceAccess` |
| `/api/social/alerts/rules` | GET, POST, PATCH | `verifyWorkspaceAccess` |

### UI (3 páginas)

| Entry Point | Descrição |
|------------|-----------|
| `/social/watchlists` | CRUD de watchlists com inline keywords/creators |
| `/social/mentions` | Grid de mentions com filtros e detail modal |
| `/social/alerts` | Timeline de alerts com severity badges e unread counter |



Monitors social media mentions, keywords, hashtags, and creators for a workspace.
Provides alerts when configurable thresholds are met.

## Source

Transplanted from Flowi/Archfy AI Social (NestJS monorepo) → BrandLegacy (Next.js + Supabase).
Donor modules: `social-listening.service.ts`, `ingestion-engine.ts`, `sentiment.service.ts`.

## Tables

| Table | Purpose | Key Constraints |
|-------|---------|-----------------|
| `social_watchlists` | Monitor configurations | UNIQUE(workspace_id, name) |
| `social_watch_keywords` | Keywords to scan for | FK → watchlists CASCADE |
| `social_watch_creators` | Creators to monitor | UNIQUE(watchlist_id, creator_username) |
| `social_mentions` | Detected mentions (enriched from v33) | UNIQUE(workspace_id, platform, media_id) |
| `social_comments` | Post-level comments with sentiment | UNIQUE(workspace_id, source_id) |
| `social_alert_rules` | Configurable alert rules | 4 rule types |
| `social_alerts` | Generated alerts | 3 severities, 3 statuses |

## Alert Rule Types

| Type | Fires when |
|------|-----------|
| `mention_spike` | Mentions in window > threshold |
| `negative_sentiment` | Negative mentions + comments > threshold |
| `competitor_mention` | Configured competitor name appears |
| `creator_volume` | Creator exceeds post threshold |

## Sentiment

2-tier: Claude API (Haiku) when `ANTHROPIC_API_KEY` is set, heuristic fallback (PT-BR/EN keywords) always available.

## API Routes

| Route | Methods | Purpose |
|-------|---------|---------|
| `/api/social/watchlists` | GET, POST, PATCH | Watchlist CRUD |
| `/api/social/watchlists/[id]` | GET, PATCH, DELETE | Single watchlist operations |
| `/api/social/watchlists/[id]/keywords` | GET, POST, DELETE | Keyword management within watchlist |
| `/api/social/watchlists/[id]/creators` | GET, POST, DELETE | Creator management within watchlist |
| `/api/social/mentions` | GET | List mentions with filters + pagination |
| `/api/social/mentions/stats` | GET | Mention stats by type and sentiment |
| `/api/social/alerts` | GET, POST | List alerts + actions (mark_read, dismiss) |
| `/api/social/alerts/rules` | GET, POST, PATCH | Alert rules CRUD (separate route) |

## Error Codes

| Code | Category | User Message |
|------|----------|-------------|
| SL-INPUT-001 | Missing workspace | Recarregar página |
| SL-INPUT-002 | Invalid body | Verificar campos |
| SL-INPUT-003 | Duplicate name | Escolher outro nome |
| SL-AUTH-001 | Permission denied | Solicitar acesso |
| SL-AUTH-002 | Workspace access | Fazer login novamente |
| SL-DATA-001 | Fetch failed | Tentar novamente |
| SL-DATA-002 | Save failed | Tentar novamente |
| SL-DATA-003 | Not found | Recurso não encontrado |

## UI Pages

- `/social/watchlists` — CRUD with inline keywords/creators
- `/social/mentions` — Grid + filters (PostCard, FiltersSidebar, PostDetailModal)
- `/social/alerts` — Timeline with severity badges + unread counter

## Contracts Layer (`lib/social-listening/contracts/`)

| File | Purpose |
|------|---------|
| `enums.ts` | MentionType, Sentiment, WatchlistStatus, AlertSeverity, AlertRuleType, Platform, etc. |
| `entities.ts` | Watchlist, WatchKeyword, WatchCreator, SocialMention, SocialComment, SocialAlert, SocialAlertRule, MentionStats |
| `dto.ts` | CreateWatchlistDTO, AddKeywordDTO, ListMentionsDTO, CreateAlertRuleDTO, etc. |
| `schemas.ts` | Zod schemas for all DTOs (createWatchlistSchema, addKeywordSchema, etc.) |
| `index.ts` | Barrel re-export |

## Service Layer

| File | Purpose |
|------|---------|
| `watchlists.ts` | listWatchlists, createWatchlist, getWatchlist, archiveWatchlist, updateWatchlist |
| `watchlist-items.ts` | addKeyword, removeKeyword, listKeywords, addWatchCreator, removeWatchCreator, listWatchCreators |


## Onda 2 — Ingestion / Scan / Capture

### Lifecycle (vivo)

```
watchlist [active]
  → validate connector (Block 1 integration check)
  → fetch posts from provider (Instagram Graph API)
  → normalize raw posts → canonical mentions
  → dedup via social_ingest_events (event_key claim)
  → persist mentions (upsert on workspace+platform+media_id)
  → evaluate alert rules (negative_sentiment, mention_spike)
  → update watchlist scan status (last_scan_at, last_scan_status)
  → log scan telemetry
```

### Scan Status Model

| Status | Meaning |
|--------|---------|
| `never` | Watchlist created, no scan yet |
| `success` | Last scan completed without errors |
| `partial` | Last scan completed with some errors |
| `failed` | Last scan failed entirely |

### Idempotency Policy

Dedup is event_key-based via `social_ingest_events`:
- Key format: `{external_post_id}:{type}:{term}` (e.g. `12345:keyword:marca`)
- UNIQUE(workspace_id, platform, event_key)
- Reprocessing same event → skipped, not duplicated
- Comments dedup via UNIQUE(workspace_id, source_id) on social_comments

### Onda 2 Capabilities

| Capability | Route | Description |
|-----------|-------|-------------|
| `scan_manual` | POST `/api/social/scan` | Manual scan of a watchlist with posts payload |
| `scan_cron` | GET `/api/cron/social-sync` | Cron-based incremental sync for all active watchlists |
| `comments_ingest` | POST `/api/social/comments/ingest` | Ingest comments for a mention |
| `connector_validation` | (internal) | Pre-scan check of provider integration status |
| `dedup` | (internal) | Event-key based dedup via social_ingest_events |
| `rate_limit` | (internal) | 200 req/hour per workspace with exponential backoff |

### Onda 2 Observability Events

| Event | Level | When |
|-------|-------|------|
| `social_scan_started` | info | Scan begins |
| `social_scan_succeeded` | info | Scan completes with duration_ms |
| `social_scan_failed` | error | Scan encounters error |
| `social_scan_skipped` | warn | Rate limit or no active watchlists |
| `social_comment_ingested` | info | Comment persisted |
| `social_dedup_hit` | info | Duplicate event_key detected |
| `social_connector_invalid` | error | Pre-scan validation failed |
| `social_scan_retry` | warn | Transient error, retrying |

### Threshold Calibration Guide

### Data Freshness Thresholds

| Env Var | Default | Meaning | Production Recommendation |
|---------|---------|---------|--------------------------|
| `SL_THRESHOLD_FRESH_HOURS` | 6 | Data is "fresh" if scanned within this window | Start at 6h. If workspace has high volume, consider 2-4h. |
| `SL_THRESHOLD_STALE_HOURS` | 24 | Informational only (stale boundary for display) | Kept at 24h for most use cases. |
| `SL_THRESHOLD_CRITICAL_HOURS` | 72 | Data is "critical" if no scan for this long | Start at 72h. Reduce to 48h for high-priority workspaces. |

### Operational Alert Thresholds

| Alert Code | Threshold | When to tune |
|-----------|-----------|-------------|
| `SL-STALE-001` (warning) | > STALE_HOURS | If too noisy, increase STALE_HOURS. If too slow to alert, decrease. |
| `SL-STALE-002` (critical) | > CRITICAL_HOURS | Should be rare. If firing often, investigate cron reliability. |
| `SL-DEDUP-001` (warning) | > 90% dedup rate | If scan is re-processing old data, check cursor/delta sync. If expected (same posts), increase to 95%. |
| `SL-CONN-001` (critical) | connector_ready = false | Not tunable — fires when connector has structural problem. |

### Alert Rule Thresholds (user-configurable per workspace)

| Rule Type | Default Threshold | Tuning Notes |
|-----------|------------------|-------------|
| `negative_sentiment` | 5 per 24h | For brands with high volume, increase to 10-20. For niche brands, 3-5 is appropriate. |
| `mention_spike` | 10 per 1h | Depends on normal volume. Set to 2-3× normal hourly rate. |
| `competitor_mention` | 1 | Usually binary — any competitor mention is worth alerting. |
| `creator_volume` | 5 | Adjust based on how many monitored creators post regularly. |

### Calibration Workflow

1. Deploy with defaults
2. After 1 week, check `scan_telemetry` events for baseline metrics
3. Adjust `SL_THRESHOLD_*` env vars based on actual scan frequency
4. Review operational alerts dashboard — tune if too noisy or too quiet
5. Per-workspace: adjust alert rule `config_json.threshold` based on mention volume

## Connector Readiness Model

### Deep Validation Flow (12 checks)

```
validateConnector(workspaceId, platform)
  → 1. platform_registered: social provider exists in registry?
  → 2. platform_operational: maturity ≠ stub?
  → 3. block1_provider_exists: integration key maps to Block 1 registry?
  → 4. block1_has_sync_capability: Block 1 hasCapability(provider, 'sync')?
  → 5. block1_has_oauth_capability: Block 1 hasCapability(provider, 'oauth_callback')?
  → 6. integration_exists: workspace_integrations row found? (shared_auth fallback)
  → 7. status_allows_scan: Block 1 status in [connected_ready, sync_ok, sync_error_transient, webhook_only]?
  → 8. has_credentials: credentials_encrypted non-empty?
  → 9. credentials_decryptable: decryptToken() succeeds?
  → 10. has_required_metadata: registry-defined metadata keys present?
  → 11. token_not_expired: token_expires_at > now?
  → 12. shared_auth_resolved: shared OAuth session resolved?
```

### Operation Readiness (derived)

| Field | When true |
|-------|-----------|
| `can_fetch_posts` | status_allows_scan ∧ has_credentials ∧ credentials_decryptable |
| `can_fetch_comments` | can_fetch_posts ∧ provider has fetchComments |
| `can_incremental_sync` | can_fetch_posts ∧ Block 1 has 'sync' capability |
| `requires_reconnect` | token_expired ∨ sync_error_permanent ∨ not_connected |

### Reason Codes

| Code | Reason |
|------|--------|
| SL-READY-001 | Platform not registered in social provider registry |
| SL-READY-002 | Provider is stub (not operational) |
| SL-READY-003 | Integration provider not in Block 1 registry |
| SL-READY-004 | Block 1 provider lacks 'sync' capability |
| SL-READY-005 | Integration not connected (no row in workspace_integrations) |
| SL-READY-006 | Status doesn't allow scan (token_expired, disabled, etc.) |
| SL-READY-007 | Credentials missing |
| SL-READY-008 | Credentials corrupted (decrypt failed) |
| SL-READY-009 | Required metadata missing (e.g. ig_user_id) |
| SL-READY-010 | Token expired (date check) |

### UI Readiness Badges

ScanStatusBanner shows 3 operation badges:
- ✓/✗ **Posts** — can_fetch_posts
- ✓/— **Comments** — can_fetch_comments
- ✓/— **Delta Sync** — can_incremental_sync

When `requires_reconnect = true`, shows "Reconectar" button linking to /integrations.

## Provider Registry

| Platform | Integration Key | Maturity | Posts | Comments | Required Metadata |
|----------|----------------|----------|-------|----------|-------------------|
| `instagram` | `meta_ads` | **production** | ✅ Meta Graph API v19 | ✅ `/comments` | `ig_user_id` |
| `tiktok` | `tiktok_ads` | **production** | ✅ TikTok API v2 `/video/list/` | ✅ `/comment/list/` | `tiktok_user_id` |

Maturity gating (feature flag):
- Cron/scan default: **production only**
- With `SOCIAL_ENABLE_BETA_PROVIDERS=true`: production + beta
- `stub`: always blocked (by fetch.ts + connector-validation)
- `getProductionProviders()`: production only
- `getBetaProviders()`: beta only
- `getEligibleProviders()`: production + (beta if flag)
- `isProviderEligible(platform)`: used by fetch.ts + connector-validation

Adding a new provider requires:
1. Create `providers/{platform}.ts` with `fetchPosts` + `fetchComments`
2. Register in `providers/init.ts` with maturity level
3. Registry auto-wires into fetch.ts, connector-validation, scheduler

Maturity levels:
- **production**: fully operational, used in scan/cron
- **beta**: operational but may have edge cases, used in scan/cron
- **stub**: registered but returns empty results, blocked by fetch.ts + connector-validation

### Onda 2 Files

| File | Purpose |
|------|---------|
| `ingestion/engine.ts` | Core scan orchestrator (scanWatchlist, evaluateAlertRules) |
| `capture/pipeline.ts` | Batch processing (processBatch: normalize + dedup + match) |
| `capture/normalizers.ts` | Raw → canonical transformers (normalizePostToMention, normalizeComment, matchKeyword) |
| `capture/types.ts` | RawPost, CanonicalMention, CanonicalComment, ScanResult, ProviderFetchResult |
| `dedup.ts` | isDuplicate, recordIngestEvent, isCommentDuplicate |
| `comments.ts` | ingestComments (batch with dedup) |
| `connector-validation.ts` | validateConnector (checks Block 1 integration status) |
| `scheduler.ts` | runSocialSync (cron orchestrator) |
| `rate-limit.ts` | canProceed, consume, withRetry (backoff) |
| `providers/instagram.ts` | fetchInstagramPosts, fetchInstagramComments (Meta Graph API) |
| `scan-observability.ts` | logScan (structured events) |

## Constitution Files

| File | Lines | Role |
|------|-------|------|
| `types.ts` | ~130 | Domain types |
| `db.ts` | ~200 | Typed Supabase helpers |
| `errors.ts` | ~70 | Error taxonomy (8 codes) |
| `observability.ts` | ~40 | Structured logging |
| `sentiment.ts` | ~70 | 2-tier sentiment analysis |
