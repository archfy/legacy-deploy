# CREATORS-CONTRACT.md — Constituição do Bloco Creator Intelligence

> **Versão:** 1.0
> **Onda:** 3 — Creator Intelligence
> **Data:** 2026-03-21

---

## 1. Propósito

O bloco Creator Intelligence é a camada **estratégica** de creators no BrandLegacy. Ele consolida sinais do Social Listening (Onda 1+2) em perfis de creators com health score, media kit, campaign briefs e matching creator↔brief.

---

## 2. Fronteira formal: Creators ≠ Influencers

| Aspecto | Creators (este bloco) | Influencers (bloco existente) |
|---|---|---|
| **Natureza** | Estratégica / Intelligence | Operacional / Comercial |
| **Foco** | Health, media kit, matching, sinais | Pedidos, cupons, sequences, renewals |
| **Fonte de dados** | Social Listening (menções, sentimento, alertas) | Shopify/Yampi (pedidos, faturamento) |
| **Score** | Health score (6 sinais sociais) | Performance (conversão, ROI) |
| **Output** | Ranking estratégico, matching brief↔creator | Gestão operacional de influenciadores |

**Regra:** esses dois domínios são complementares. Não se misturam. Não se duplicam.

---

## 3. Catálogo de subdomínios

### 3.1 Creator Profile

Perfil canônico de um creator dentro de um workspace. Suporta múltiplas plataformas apontando para o mesmo creator.

### 3.2 Platform Profile

Dados específicos por plataforma (seguidores, engajamento, views) vinculados ao creator canonical.

### 3.3 Health Score

Score de 0–100 computado a partir de 6 sinais sociais. Classificado em tiers: excellent (≥80), good (≥60), average (≥40), poor (≥1), unknown (0).

### 3.4 Media Kit

Snapshot estratégico do creator: headline, bio, audiência, plataformas, categorias, links. Pode ser gerado automaticamente a partir dos platform profiles.

### 3.5 Campaign Brief

Definição de campanha de um workspace: objetivo, audiência, plataformas, categorias, tom, budget, must-have/nice-to-have. Status: draft → active → completed/cancelled.

### 3.6 Creator Matching

Engine de ranking creator↔brief com 7 sinais ponderados e explicação por sinal.

### 3.7 Sentiment Enrichment

Ponte entre Social Listening e Creator Intelligence. Agrega sentimento das menções por creator, com trend (improving/declining/stable).

---

## 4. Capacidades obrigatórias

| Capacidade | Implementação |
|---|---|
| Criar/listar/editar creator profiles | `lib/creators/profile.ts` + API |
| Vincular múltiplas plataformas | `creator_platform_profiles` |
| Computar health score | `lib/creators/health.ts` |
| Renderizar media kit | `lib/creators/media-kit.ts` + UI panel |
| Auto-gerar media kit | `generateMediaKit()` |
| CRUD de briefs | `lib/creators/campaign-brief.ts` + API |
| Matching creator↔brief | `lib/creators/matching.ts` + API |
| Ranking de super-creators | `/creators/super-creators` |
| Observabilidade | `lib/creators/observability.ts` |

---

## 5. Lifecycle do bloco

```
creator criado → platform profiles sincronizados
    → health score computado → media kit gerado
    → brief criado → matching computado
    → ranking visualizado em /creators e /creators/super-creators
```

---

## 6. Status e tiers

### Health tiers

| Tier | Score range | Significado |
|---|---|---|
| excellent | ≥ 80 | Creator de alto impacto, sinais consistentes |
| good | 60–79 | Creator saudável, bons indicadores |
| average | 40–59 | Creator com potencial, sinais mistos |
| poor | 1–39 | Creator em risco, sinais fracos ou negativos |
| unknown | 0 | Sem dados suficientes para classificar |

### Brief statuses

| Status | Significado |
|---|---|
| draft | Rascunho, ainda em elaboração |
| active | Brief ativo, pode receber matches |
| completed | Campanha finalizada |
| cancelled | Brief cancelado |

---

## 7. Mapa das tabelas

| Tabela | Descrição | FK principal |
|---|---|---|
| `creator_profiles` | Perfil canônico | `workspace_id` → workspaces |
| `creator_platform_profiles` | Dados por plataforma | `creator_id` → creator_profiles |
| `creator_health_scores` | Health score histórico | `creator_id`, `workspace_id` |
| `creator_media_kits` | Media kit (1:1 por creator) | `creator_id` |
| `campaign_briefs` | Briefs de campanha | `workspace_id` |
| `creator_matches` | Matches brief↔creator | `brief_id`, `creator_id` |

---

## 8. Mapa das rotas API

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/creators` | Listar creators do workspace |
| POST | `/api/creators` | Criar creator |
| GET | `/api/creators/[id]` | Detalhe do creator + platform profiles |
| PATCH | `/api/creators/[id]` | Atualizar creator |
| GET | `/api/creators/[id]/health` | Último health score |
| POST | `/api/creators/[id]/health` | Recomputar health score |
| GET | `/api/creators/[id]/media-kit` | Media kit atual |
| PUT | `/api/creators/[id]/media-kit` | Criar/atualizar media kit |
| GET | `/api/creators/briefs` | Listar briefs |
| POST | `/api/creators/briefs` | Criar brief |
| PATCH | `/api/creators/briefs` | Atualizar brief |
| GET | `/api/creators/matches` | Matches por brief |
| POST | `/api/creators/matches` | Computar matches |

---

## 9. Mapa das páginas UI

| Rota | Descrição |
|---|---|
| `/creators` | Listagem de creators com filtros e health badges |
| `/creators/[id]` | Detalhe: perfil, platform profiles, health, media kit |
| `/creators/super-creators` | Ranking de creators por health score |

---

## 10. Componentes UI

| Componente | Descrição |
|---|---|
| `CreatorCard` | Card de creator com avatar, handle, health badge |
| `CreatorHealthBadge` | Badge visual de tier + score |
| `CreatorFilters` | Filtro por plataforma e busca por nome |
| `CreatorMediaKitPanel` | Painel de media kit renderizável |
| `CreatorMatchList` | Lista ranqueada de matches com explicação |
| `BriefForm` | Formulário de brief (create/edit) |

---

## 11. Health score — sinais e pesos

| Sinal | Peso | Descrição |
|---|---|---|
| mention_frequency | 0.20 | Quantidade de menções nos últimos 30 dias |
| sentiment_trend | 0.20 | Proporção de menções positivas |
| recent_engagement | 0.20 | Engajamento médio das menções |
| watchlist_presence | 0.10 | Presença em watchlists ativas |
| negative_alert_count | 0.15 | Alertas negativos (invertido: 0 = melhor) |
| activity_consistency | 0.15 | Distribuição de atividade ao longo dos 30 dias |

---

## 12. Matching — sinais e pesos

| Sinal | Peso | Descrição |
|---|---|---|
| platform_compatible | 0.15 | Plataforma do creator está no brief |
| category_compatible | 0.20 | Overlap de categorias (media kit × brief) |
| audience_fit | 0.10 | Fit de audiência (heurístico) |
| health_score | 0.20 | Health score do creator |
| sentiment_recent | 0.15 | Sentimento nas menções recentes |
| engagement | 0.10 | Engajamento médio |
| negative_alert_penalty | 0.10 | Penalização por alertas negativos |

---

## 13. Relação com Social Listening (Onda 1+2)

O bloco Creator Intelligence **consome** dados do Social Listening:

- `social_mentions` → sinais de frequência, sentimento, engajamento
- `social_alerts` → sinais de alertas negativos
- `social_watch_creators` → presença em watchlists

O Social Listening **não depende** do Creator Intelligence. A relação é unidirecional.

---

## 14. Relação com Influencers (bloco existente)

O bloco Creator Intelligence **não depende** do bloco Influencers e **não é dependido** por ele. São domínios paralelos com fontes de dados distintas.

Uma futura integração pode criar um **bridge** entre os dois (ex: enriquecer influencers com health score), mas isso não faz parte da Onda 3.

---

## 15. Observabilidade — eventos

| Evento | Quando |
|---|---|
| `ci:creator_profile_created` | Creator criado |
| `ci:creator_health_computed` | Health score computado |
| `ci:creator_media_kit_updated` | Media kit atualizado |
| `ci:brief_created` | Brief criado |
| `ci:creator_match_computed` | Matching computado para um brief |

---

## 16. Anti-redundância

O bloco Creator Intelligence **NÃO contém**:

- Auth do projeto-doador
- Middleware do projeto-doador
- Multi-org do projeto-doador
- Shell/layout do projeto-doador
- Bootstrap Nest do projeto-doador
- Código duplicado do bloco Influencers

Usa exclusivamente a stack do BrandLegacy: Next.js, Supabase, auth via `verifyWorkspaceAccess`.

---

## 17. Matching — Audience Fit Logic

O sinal `audience_fit` usa keyword overlap real entre `brief.target_audience` e o corpus textual do creator:

**Fontes do creator corpus:**
- `creator_profiles.bio`
- `creator_media_kits.categories`
- `creator_media_kits.audience_summary`

**Pipeline:**
1. Tokenize brief target_audience: lowercase, strip accents, remove stopwords, min 2 chars
2. Tokenize creator corpus (mesma pipeline)
3. Compute overlap: `matched_tokens / total_brief_tokens × 100`
4. Score 0–100 baseado no overlap ratio

**Fallbacks:**
- Sem `target_audience` no brief → score 80 (neutro)
- Sem texto no creator → score 30 (penalizado)

---

## 18. Matching — Rate-Limit e Calibração

### Variáveis de ambiente

| Env | Default | Descrição |
|---|---|---|
| `CI_MATCH_BATCH_SIZE` | 100 | Máximo de creators scored por invocação |
| `CI_MATCH_CONCURRENCY` | 5 | Creators scored em paralelo por batch |

### Guia de calibração

O custo de `computeMatches` é O(N × Q) onde:
- N = número de creators ativos no workspace
- Q = queries por creator (health score + mentions + alerts + media kit + watchlists)

**Para workspaces pequenos (≤50 creators):** defaults são adequados.

**Para workspaces médios (50–200 creators):** manter `CI_MATCH_BATCH_SIZE=100` e `CI_MATCH_CONCURRENCY=5`. Monitorar `match_telemetry.duration_ms`. Se > 10s, reduzir concurrency.

**Para workspaces grandes (200+ creators):** aumentar `CI_MATCH_BATCH_SIZE` para 200 e `CI_MATCH_CONCURRENCY` para 10, monitorando rate-limits das APIs de Social Listening. Creators além do batch são skipped e reportados em `match_telemetry.creators_skipped`.

### Métricas para monitorar

- `ci:match_telemetry.duration_ms` — tempo total
- `ci:match_telemetry.creators_scored` vs `creators_skipped` — cobertura
- `ci:match_telemetry.avg_score` — distribuição de qualidade

---

## 19. Telemetria Consolidada — Match Telemetry

Emitido após cada `computeMatches`:

| Campo | Tipo | Descrição |
|---|---|---|
| `workspace_id` | string | Workspace |
| `brief_id` | string | Brief computado |
| `creators_scored` | number | Creators efetivamente scored |
| `creators_skipped` | number | Creators pulados por rate-limit |
| `matches_persisted` | number | Matches salvos no DB |
| `avg_score` | number | Score médio dos matches |
| `top_score` | number | Maior score |
| `bottom_score` | number | Menor score |
| `duration_ms` | number | Tempo total da operação |

---

## 20. Plataformas — Live vs Future Contract

| Plataforma | Maturity | Social Listening Bridge | Health Score | Matching |
|---|---|---|---|---|
| instagram | **live** | Completo (mentions, comments, alerts) | Real (6 sinais) | Completo (7 sinais) |
| tiktok | **live** | Completo (mentions, alerts; comments limitado) | Real | Completo |
| youtube | **future_contract** | Não existe | Baseline (50) | Parcial (manual categories + audience fit) |
| twitter | **future_contract** | Não existe | Baseline (50) | Parcial |

Plataformas `future_contract` são aceitas em profiles e media kits, mas health score e matching usam valores baseline/fallback. Requerem providers de API em ondas futuras.
