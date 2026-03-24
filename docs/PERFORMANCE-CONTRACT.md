# PERFORMANCE-CONTRACT.md — Constituição do Bloco 3: Performance Intelligence

> **Versão:** 1.0
> **Onda:** 4 — Performance Intelligence
> **Data:** 2026-03-22

---

## 1. Identidade formal

**Nome:** Bloco 3 — Performance Intelligence

**Definição:** Macrobloco responsável por transformar sinais já coletados pelo sistema (integrações, social listening, creators) em leitura operacional e analítica de negócio. Ele agrega, sintetiza, compara e operacionaliza a performance de marcas e influenciadores.

**Papel no sistema:** O Bloco 3 é a camada de **leitura e operação**. Não coleta dados (Integrações). Não faz intelligence estratégica de creators (Creator Intelligence). Não gerencia pipeline/kanban (Pipeline). Ele **consome** sinais upstream e produz dashboards, relatórios, comparações e operação comercial de influenciadores.

---

## 2. Subdomínios oficiais

O Bloco 3 possui exatamente **3 subdomínios**. Nenhum a mais, nenhum a menos.

### 2.A — Métricas

Responsável por:
- Agregação de métricas de mídia (Meta Ads, Google Ads) e e-commerce (Shopify, Yampi)
- Comparação temporal (período vs. período)
- Leitura consolidada de KPIs
- Relatórios quantitativos
- Geração de relatórios analíticos via IA

### 2.B — Performance

Responsável por:
- Dashboard executivo de performance
- Síntese analítica de resultados
- Health e trends de performance
- Relatório de performance por período
- Componentes de visualização (score cards, gráficos, comparativos)

### 2.C — Influencers Ops

Responsável por:
- Cadastro e gestão operacional de influenciadores
- Tracking de orders (via Yampi/Shopify)
- Tracking de coupons (criação, uso, performance)
- Tracking de attribution (GA4)
- Renewals (renovação de contratos)
- Sequences (sequências de ativação)
- Performance operacional individual de influenciadores
- Preview de métricas de influenciadores

---

## 3. Fronteiras formais

### 3.1 — O que NÃO pertence ao Bloco 3

| Domínio | Motivo |
|---|---|
| Social Listening | Bloco separado — coleta e monitoramento de menções |
| Ingestion / Scan / Capture | Pertence ao Social Listening |
| Creator Intelligence | Bloco separado — health score, media kit, matching, estratégia |
| Pipeline / Kanban | Bloco separado — workflow operacional transversal |
| Ads Monitorados | Pertence ao Pipeline |
| Integrações | Conexão e coleta de providers |
| Marketplaces | Bloco separado — Mercado Livre, consolidação marketplace |
| Observer | Modo transversal de auditoria |
| Companies / Admin / Auth | Infraestrutura transversal |

### 3.2 — Relação com blocos upstream

- **Social Listening** → upstream — fornece menções e sentimento
- **Creator Intelligence** → upstream — fornece health scores e perfis estratégicos
- **Integrações** → upstream — fornece tokens e dados brutos de providers
- **Pipeline** → correlacionado — pode consumir dados de influencers ops

**Regra:** o Bloco 3 consome sinais desses blocos. Não os absorve. Não os duplica.

### 3.3 — Fronteira Creators vs. Influencers

| Aspecto | Creators (Creator Intelligence) | Influencers Ops (este bloco) |
|---|---|---|
| **Natureza** | Estratégica / Intelligence | Operacional / Comercial |
| **Foco** | Health, media kit, matching, sinais sociais | Pedidos, cupons, sequences, renewals, attribution |
| **Fonte de dados** | Social Listening (menções, sentimento) | Shopify/Yampi (pedidos, faturamento), GA4 |
| **Score** | Health score (6 sinais sociais) | Performance (conversão, ROI, orders) |
| **Output** | Ranking estratégico, matching brief↔creator | Gestão operacional, tracking comercial |

---

## 4. Capacidades obrigatórias

### 4.A — Métricas

| Capability | Descrição |
|---|---|
| `load_metrics_dashboard` | Carrega dashboard principal de métricas agregadas |
| `compare_periods` | Compara métricas entre dois períodos |
| `aggregate_media_metrics` | Agrega métricas de mídia (Meta Ads, Google Ads) |
| `aggregate_ecommerce_metrics` | Agrega métricas de e-commerce (Shopify, Yampi) |
| `export_metrics_snapshot` | Gera snapshot exportável de métricas |
| `generate_ai_report` | Gera relatório analítico via IA (Anthropic) |

### 4.B — Performance

| Capability | Descrição |
|---|---|
| `load_performance_dashboard` | Carrega dashboard executivo de performance |
| `compute_performance_summary` | Computa resumo de performance por período |
| `generate_report_insights` | Gera insights analíticos sobre a performance |
| `surface_kpi_health` | Indica saúde de KPIs (subindo/descendo/estável) |
| `surface_trends` | Detecta tendências nos dados de performance |

### 4.C — Influencers Ops

| Capability | Descrição |
|---|---|
| `list_influencers` | Lista influenciadores de um workspace |
| `create_influencer` | Cadastra novo influenciador |
| `update_influencer` | Atualiza dados de influenciador |
| `track_orders` | Consulta pedidos atribuídos a influenciadores |
| `track_coupons` | Gerencia e rastreia cupons de influenciadores |
| `create_coupon` | Cria cupom de desconto na plataforma (Shopify) |
| `track_attribution` | Consulta dados de attribution via GA4 |
| `manage_sequences` | CRUD de sequências de ativação |
| `manage_renewals` | CRUD de renovações de contrato |
| `preview_influencer` | Preview de métricas de um influenciador |
| `compute_influencer_performance` | Computa performance operacional agregada |

---

## 5. Lifecycle

### 5.1 — Lifecycle canônico do bloco

```
ingest upstream signals
  → normalize
    → aggregate
      → analyze
        → render dashboard/report
          → operationalize influencer actions
            → compare/review
```

### 5.2 — Lifecycle por subdomínio

**Métricas:**
```
coleta upstream (integrações) → normalização → agregação por provider → comparação temporal → renderização dashboard → geração relatório IA
```

**Performance:**
```
agregação (multi-provider) → síntese executiva → health/trend detection → relatório por período → renderização dashboard
```

**Influencers Ops:**
```
cadastro → tracking (orders + coupons + attribution) → sequences → renewals → análise de performance operacional
```

---

## 6. Outputs oficiais

O Bloco 3 produz os seguintes outputs formais:

| Output | Subdomínio | Descrição |
|---|---|---|
| Dashboard de métricas | Métricas | Visão consolidada de KPIs de mídia e e-commerce |
| Dashboard de performance | Performance | Visão executiva com health, trends e resumo |
| Relatório analítico IA | Métricas | Relatório gerado por IA com insights |
| Comparação temporal | Métricas | Comparativo período vs. período |
| Lista de influenciadores | Influencers Ops | Tabela com filtros, busca e status |
| Performance operacional | Influencers Ops | Métricas individuais por influenciador |
| Attribution summary | Influencers Ops | Resumo de atribuição GA4 por influenciador |
| Orders summary | Influencers Ops | Resumo de pedidos por influenciador/cupom |
| Coupons summary | Influencers Ops | Resumo de cupons ativos e performance |
| Renewals status | Influencers Ops | Status de renovações (pendente/ativa/expirada) |
| Sequences status | Influencers Ops | Status de sequências de ativação |

---

## 7. Mapa de rotas

### 7.A — Métricas / Performance

| Rota | Método(s) | Subdomínio | Capability |
|---|---|---|---|
| `app/api/performance/metrics/route.ts` | GET | Métricas + Performance | `load_metrics_dashboard`, `aggregate_media_metrics`, `aggregate_ecommerce_metrics` |
| `app/api/metricas/relatorio/route.ts` | POST | Métricas | `generate_ai_report` |

### 7.B — Influencers Ops

| Rota | Método(s) | Capability |
|---|---|---|
| `app/api/influencers/route.ts` | GET, POST, PATCH | `list_influencers`, `create_influencer`, `update_influencer` |
| `app/api/influencers/orders/route.ts` | GET | `track_orders` |
| `app/api/influencers/performance/route.ts` | GET | `compute_influencer_performance` |
| `app/api/influencers/preview/route.ts` | GET | `preview_influencer` |
| `app/api/influencers/renewals/route.ts` | GET, POST, PATCH | `manage_renewals` |
| `app/api/influencers/sequences/route.ts` | GET, POST, PATCH | `manage_sequences` |
| `app/api/influencers/create-coupon/route.ts` | POST | `create_coupon` |
| `app/api/influencers/ga4-attribution/route.ts` | GET | `track_attribution` |

**Total: 10 rotas API** (2 Métricas/Performance + 8 Influencers Ops)

---

## 8. Mapa de páginas

### 8.A — Métricas

| Arquivo | Tipo | Descrição | Linhas |
|---|---|---|---|
| `app/(student)/metricas/page.tsx` | Page | Entry point da página de métricas | — |
| `app/(student)/metricas/MetricsClient.tsx` | Client | Dashboard principal de métricas (monolítico) | 979 |
| `app/(student)/metricas/loading.tsx` | Loading | Skeleton de carregamento | — |

### 8.B — Performance

| Arquivo | Tipo | Descrição | Linhas |
|---|---|---|---|
| `app/(student)/performance/page.tsx` | Page | Entry point do dashboard de performance | — |
| `app/(student)/performance/PerformanceDashboardClient.tsx` | Client | Dashboard de performance (monolítico) | 851 |
| `app/(student)/performance/PerformanceComponents.tsx` | Components | Componentes visuais de performance | 167 |
| `app/(student)/performance/performance-utils.ts` | Utils | Funções auxiliares de performance | 240 |
| `app/(student)/performance/loading.tsx` | Loading | Skeleton de carregamento | — |

### 8.C — Influencers Ops

| Arquivo | Tipo | Descrição | Linhas |
|---|---|---|---|
| `app/(student)/metricas/InfluencersTab.tsx` | Tab/Client | Tab principal de influenciadores (monolítico) | 749 |
| `app/(student)/metricas/InfluencerFormModal.tsx` | Modal | Formulário de criação/edição de influenciador | 477 |
| `app/(student)/metricas/InfluencerRenewalModal.tsx` | Modal | Modal de renovação de contrato | 177 |
| `app/(student)/metricas/InfluencerComponents.tsx` | Components | Componentes visuais de influenciadores | 98 |
| `app/(student)/metricas/influencers-utils.ts` | Utils | Funções auxiliares de influenciadores | 132 |

**Nota:** Os artefatos de Influencers Ops estão fisicamente dentro de `app/(student)/metricas/`, não em diretório próprio. Isso é um gap estrutural documentado na seção 10.

---

## 9. Mapa de artefatos atuais

### Por família

#### Páginas (Page)
- `app/(student)/metricas/page.tsx`
- `app/(student)/performance/page.tsx`

#### Clients (Client Components)
- `app/(student)/metricas/MetricsClient.tsx` (979 linhas)
- `app/(student)/performance/PerformanceDashboardClient.tsx` (851 linhas)
- `app/(student)/metricas/InfluencersTab.tsx` (749 linhas)

#### Modais
- `app/(student)/metricas/InfluencerFormModal.tsx` (477 linhas)
- `app/(student)/metricas/InfluencerRenewalModal.tsx` (177 linhas)

#### Componentes
- `app/(student)/metricas/InfluencerComponents.tsx` (98 linhas)
- `app/(student)/performance/PerformanceComponents.tsx` (167 linhas)

#### Rotas API
- `app/api/performance/metrics/route.ts` (102 linhas)
- `app/api/metricas/relatorio/route.ts` (74 linhas)
- `app/api/influencers/route.ts` (119 linhas)
- `app/api/influencers/orders/route.ts` (35 linhas)
- `app/api/influencers/performance/route.ts` (202 linhas)
- `app/api/influencers/preview/route.ts` (32 linhas)
- `app/api/influencers/renewals/route.ts` (98 linhas)
- `app/api/influencers/sequences/route.ts` (99 linhas)
- `app/api/influencers/create-coupon/route.ts` (88 linhas)
- `app/api/influencers/ga4-attribution/route.ts` (178 linhas)

#### Utils
- `app/(student)/metricas/influencers-utils.ts` (132 linhas)
- `app/(student)/performance/performance-utils.ts` (240 linhas)

#### Loading
- `app/(student)/metricas/loading.tsx`
- `app/(student)/performance/loading.tsx`

#### Testes existentes
- `__tests__/lib/performance-utils.test.ts` (166 linhas)

#### Lib
- `lib/performance/` — **9 módulos** (contracts, metrics, periods, format, dashboard, goals, insights, report, db, observability)
- `lib/influencers/` — **12 módulos** (contracts, performance, tiers, ranking, formats, attribution, orders, coupons, renewals, sequences, db, observability)

**Total de artefatos inventariados: 41+ arquivos** (2 pages, 3 clients, 2 modais, 2 components, 10 routes, 2 utils shims, 2 loading, 7 testes, 21 lib modules)

---

## 10. Mapa de refatoração

### 10.1 — Gaps estruturais

| # | Gap | Severidade | Descrição |
|---|---|---|---|
| R1 | Ausência de `lib/performance/` | Alta | O bloco não possui camada de lógica de negócio em lib/, ao contrário de creators, pipeline, social-listening e marketplaces |
| R2 | Ausência de `lib/influencers/` | Alta | Influencers Ops não possui contratos, validação, errors, observability em lib/ |
| R3 | Monolitismo de `MetricsClient.tsx` | Alta | 979 linhas num único componente — agrega múltiplas tabs, gráficos, filtros e estados |
| R4 | Monolitismo de `PerformanceDashboardClient.tsx` | Alta | 851 linhas — mistura fetch, transformação, renderização e lógica de comparação |
| R5 | Monolitismo de `InfluencersTab.tsx` | Alta | 749 linhas — mistura CRUD, tracking, tabela, filtros e estados |
| R6 | Influencers Ops dentro de `metricas/` | Média | Artefatos de Influencers Ops estão fisicamente no diretório de Métricas, sem separação |
| R7 | Baixa cobertura de testes | Alta | Apenas 1 teste existente (`performance-utils.test.ts`). Nenhum teste para influencers, nenhum teste de rotas API, nenhum teste de componentes do bloco |
| R8 | Fronteiras difusas entre subdomínios | Média | MetricsClient.tsx contém tabs que misturam Métricas e Influencers Ops. Não há separação clara |
| R9 | Lógica de negócio inline nas rotas | Média | Rotas API contêm lógica de negócio diretamente, sem camada intermediária |
| R10 | Ausência de observability | Média | Nenhuma emissão de eventos de telemetria ou audit do bloco |

### 10.2 — Destino de refatoração (próximas etapas)

| Gap | Destino |
|---|---|
| R1 | Criar `lib/performance/` com contracts, validate, errors, observability, db |
| R2 | Criar `lib/influencers/` com contracts, validate, errors, observability, db |
| R3 | Decompor MetricsClient em sub-componentes por concern |
| R4 | Decompor PerformanceDashboardClient em sub-componentes |
| R5 | Decompor InfluencersTab em sub-componentes |
| R6 | Mover artefatos de Influencers Ops para diretório próprio ou nomear explicitamente |
| R7 | Criar testes de rota, integração e componentes para o bloco |
| R8 | Separar concerns nos clients monolíticos |
| R9 | Extrair lógica de negócio das rotas para lib/ |
| R10 | Adicionar observability seguindo padrão de outros blocos |

**Nota:** Nenhuma dessas refatorações é escopo desta etapa. Esta etapa apenas congela o mapa.

---

## 11. Contratos em código

Os contratos mínimos do bloco estão ancorados em:

- `lib/performance/contracts.ts` — tipos, enums e constantes do subdomínio Métricas + Performance
- `lib/influencers/contracts.ts` — tipos, enums e constantes do subdomínio Influencers Ops

Esses contratos são o **núcleo tipado** do bloco. Toda refatoração futura deve respeitar esses tipos.

---

## 12. Teste de constituição

O teste estrutural mínimo está em:

- `__tests__/lib/performance-constitution.test.ts`

Verifica: existência do contrato humano, existência dos contratos em código, presença dos 3 subdomínios, presença de capacidades, lifecycle, outputs, mapa de rotas, mapa de páginas e mapa de refatoração.

---

## 13. Mapa de encapsulamento do núcleo (GAP 2)

> Adicionado em 2026-03-22 após execução do GAP 2 — Encapsulamento da lógica central.

### 13.1 — O que foi movido para `lib/performance/*`

| Módulo | Origem | O que encapsula |
|---|---|---|
| `contracts.ts` | GAP 1 | Tipos, enums, constantes do bloco |
| `periods.ts` | `performance-utils.ts` + `influencers-utils.ts` | Period resolution, filterByPeriod, DateRange, comparison — canonical source |
| `format.ts` | `performance-utils.ts` + inline helpers | fmtCurrency, fmtNumber, fmtCompact, n(), round2() — canonical source |
| `metrics.ts` | `MetricsClient.tsx` | Ads aggregation (daily, campaign, enrichment, sort), AdsTotals, funnel, Yampi aggregation (totals, daily, products, state, payment) |
| `dashboard.ts` | `performance-utils.ts` | RawMetrics, EMPTY_RAW, deriveMetrics, DerivedMetrics, Integration |
| `goals.ts` | `PerformanceDashboardClient.tsx` | Goals type, getPace, getPaceInverted, computeProjections |
| `insights.ts` | `performance-utils.ts` | generateInsights (ROAS, CPS, conversão, ticket, cupons) |
| `report.ts` | `metricas/relatorio/route.ts` | REPORT_SYSTEM_PROMPT, buildReportPayload, prepareReportCampaigns |
| `db.ts` | Routes + `metricas/page.tsx` | fetchPerformanceMetrics (RPC), fetchIntegrationsStatus, fetchGoalsFromPlan, fetchAdsMetrics, fetchYampiMetrics, fetchYampiOrders, normalizers |
| `observability.ts` | Novo | logPerformance + PERF_EVENTS (4 eventos) |

### 13.2 — O que foi movido para `lib/influencers/*`

| Módulo | Origem | O que encapsula |
|---|---|---|
| `contracts.ts` | GAP 1 | Tipos, enums, constantes do subdomínio |
| `performance.ts` | `influencers/performance/route.ts` | computeInfluencerPerformance, groupOrdersByCoupon, CouponOrder, daysBetween |
| `tiers.ts` | `influencers-utils.ts` | Tier, FeeType, FEE_TYPES, NICHES, CONTENT_TYPES, filterByTier |
| `ranking.ts` | `InfluencersTab.tsx` | rankInfluencers, RankedInfluencer (trend computation) |
| `formats.ts` | `influencers-utils.ts` | ViewType, VIEWS, buildUtmFullUrl, getCurrentMonth, re-exports de format |
| `attribution.ts` | `ga4-attribution/route.ts` | resolveGa4Access, fetchInfluencersWithUtm, fetchGa4Attribution, mapAttributionToInfluencers |
| `orders.ts` | `orders/route.ts` + `preview/route.ts` + `performance/route.ts` | fetchCouponOrders (paginado), fetchOrdersByCoupon, previewCoupon |
| `coupons.ts` | `create-coupon/route.ts` | resolveYampiAlias, createYampiCoupon |
| `renewals.ts` | `renewals/route.ts` | listRenewals, createRenewal, updateRenewal |
| `sequences.ts` | `sequences/route.ts` | listSequences, replaceSequences, updateSequence |
| `db.ts` | `influencers/performance/route.ts` | computeAllPerformance (orchestration completa) |
| `observability.ts` | Novo | logInfluencer + INF_EVENTS (6 eventos) |

### 13.3 — Rotas adelgaçadas

| Rota | Antes | Depois | O que mudou |
|---|---|---|---|
| `performance/metrics/route.ts` | 102 linhas (RPC + integrations + goals inline) | 29 linhas | Delega a `lib/performance/db` |
| `metricas/relatorio/route.ts` | 74 linhas (system prompt + payload inline) | 37 linhas | Delega a `lib/performance/report` |
| `influencers/performance/route.ts` | 202 linhas (a mais pesada — toda a lógica inline) | 41 linhas | Delega a `lib/influencers/db.computeAllPerformance` |
| `influencers/orders/route.ts` | 35 linhas | 25 linhas | Delega a `lib/influencers/orders` |
| `influencers/preview/route.ts` | 32 linhas | 20 linhas | Delega a `lib/influencers/orders.previewCoupon` |
| `influencers/create-coupon/route.ts` | 88 linhas | 25 linhas | Delega a `lib/influencers/coupons` |
| `influencers/ga4-attribution/route.ts` | 178 linhas | 29 linhas | Delega a `lib/influencers/attribution` |
| `influencers/renewals/route.ts` | 98 linhas | 46 linhas | Delega a `lib/influencers/renewals` |
| `influencers/sequences/route.ts` | 99 linhas | 46 linhas | Delega a `lib/influencers/sequences` |

### 13.4 — UI adelgaçada

| Arquivo | Antes | Depois | O que saiu |
|---|---|---|---|
| `MetricsClient.tsx` | 979 linhas | 747 linhas | Ads aggregation, campaign grouping, totals computation, funnel logic, Yampi aggregation (totals, daily, products, state, payment), filterByPeriod, formatters — tudo movido para `lib/performance/metrics.ts` e `lib/performance/periods.ts` |
| `PerformanceDashboardClient.tsx` | 851 linhas | 851 linhas (lógica movida via shim) | deriveMetrics, goals, insights, formatters agora vêm de `lib/performance/*` via shim `performance-utils.ts` |
| `InfluencersTab.tsx` | 749 linhas | 749 linhas (lógica movida via shim) | Tiers, ranking, formats, period resolution agora vêm de `lib/influencers/*` via shim `influencers-utils.ts` |

### 13.5 — Padronização alcançada

- **Period** agora tem canonical source em `lib/performance/periods.ts` — usado por Métricas, Performance e Influencers Ops
- **Formatadores** agora em `lib/performance/format.ts` — single source para `fmtCurrency`, `fmtNumber`, `fmtCompact`, `n()`
- `performance-utils.ts` e `influencers-utils.ts` viraram **thin shims** que re-exportam de `lib/`
- Zero duplicação de `Period` type ou resolvers entre subdomínios

### 13.6 — O que ainda permanece pesado (próximo gap)

| Arquivo | Linhas | O que falta |
|---|---|---|
| `MetricsClient.tsx` | 747 | Ainda contém 4 tabs, sync handlers, icons SVG, markdownToHtml, report UI. Decomposição em sub-componentes é próximo gap. |
| `PerformanceDashboardClient.tsx` | 851 | Ainda contém SyncModal e GoalsModal inline. Decomposição de modais em componentes próprios. |
| `InfluencersTab.tsx` | 749 | Ainda contém 4 views + CRUD + modais inline. Decomposição por view e extração de modais. |
| `metricas/page.tsx` | 205 | SSR data fetch poderia usar `lib/performance/db` diretamente (parcialmente possível). |
| Validação de input | — | Rotas usam validação inline. Poderia ter `lib/performance/validate.ts` e `lib/influencers/validate.ts`. |
| Errors taxonomy | — | Sem `errors.ts` dedicado como outros blocos. |

### 13.7 — Cobertura de testes

| Suite | Testes | O que cobre |
|---|---|---|
| `performance-constitution.test.ts` | 32 | Constituição (GAP 1) |
| `performance-utils.test.ts` | 22 | Utils originais (pré-existente) |
| `performance-metrics-core.test.ts` | 12 | Aggregation, funnel, yampi (GAP 2) |
| `performance-dashboard-core.test.ts` | 23 | deriveMetrics, goals, insights, periods, format (GAP 2) |
| `influencer-performance-core.test.ts` | 9 | Performance calc, tiers, ranking (GAP 2) |
| `influencer-attribution-core.test.ts` | 7 | Attribution mapping, UTM, formats (GAP 2) |
| `influencer-renewals-sequences-core.test.ts` | 14 | Structural + observability (GAP 2) |
| **Total GAP 1+2** | **119** | — |

---

## 14. Mapa de decomposição das superfícies (GAP 3)

> Adicionado em 2026-03-22 após execução do GAP 3 — Decomposição das superfícies e prova proporcional.

### 14.1 — Monólitos quebrados

| Arquivo | Antes | Depois | Estratégia |
|---|---|---|---|
| `MetricsClient.tsx` | 979 linhas | **128 linhas** | Compositor puro usando `useMetricsDashboard` hook + 7 subviews |
| `PerformanceDashboardClient.tsx` | 851 linhas | **68 linhas** | Compositor puro usando `usePerformanceDashboard` hook + 8 subviews |
| `InfluencersTab.tsx` | 749 linhas | **127 linhas** | Compositor com CRUD handlers usando `useInfluencersOps` hook + 5 subviews |

### 14.2 — Subviews criadas

**Métricas** (`components/metricas/`)

| Componente | Responsabilidade |
|---|---|
| `MetricsTabs.tsx` | Tab selector (Meta/Google/Yampi/Influenciadores) com PROVIDER_LABELS |
| `MetricsHeader.tsx` | Filtros de período, sync button, report button, custom range |
| `MetricsKpiGrid.tsx` | KPI cards para Ads (2 rows×5) e Yampi (2 rows) |
| `MetricsChartPanel.tsx` | Charts Recharts (Ads spend×revenue, Yampi revenue/dia) |
| `MetricsCampaignTable.tsx` | Tabela de campanhas com sort por 8 colunas |
| `YampiMetricsPanel.tsx` | Top 5 Produtos, Por Estado, Forma de Pagamento |
| `InfluencersMetricsPanel.tsx` | Wrapper que monta InfluencersTab dentro do contexto de Métricas |

**Performance** (`components/performance/`)

| Componente | Responsabilidade |
|---|---|
| `PerformanceHeader.tsx` | MTD info bar, data source labels, period pills, stale/goals banners |
| `PerformanceKpiGrid.tsx` | 3 rows × 5 KPI cards com pace indicators |
| `PerformanceGaugePanel.tsx` | 2 gauge cards (receita diária vs meta, investimento) |
| `PerformanceInsightsPanel.tsx` | Collapsible insights panel (até 3 insights) |
| `PerformanceProjectionPanel.tsx` | Projeção fim de mês (4 mini stats) |
| `SyncModal.tsx` | Modal multi-source sync (Meta/Google/Yampi/Shopify) |
| `GoalsModal.tsx` | Modal de metas mensais com import do Mídia Plan |
| `PerformanceGoalsPanel.tsx` | Painel de metas com pace indicators por meta |

**Influencers Ops** (`components/influencers/`)

| Componente | Responsabilidade |
|---|---|
| `InfluencersToolbar.tsx` | Filtros de período, view selector, sync, add button |
| `InfluencersConsolidatedView.tsx` | KPIs consolidados (macro vs micro counts, ROAS) |
| `InfluencersTierView.tsx` | KPIs por tier + tabela com CRUD actions e GA4 |
| `InfluencersRankingView.tsx` | Pódio top 3 + tabela completa com trend |
| `InfluencerRow.tsx` | Row individual de influenciador com actions (edit/renewal/toggle) |
| `InfluencerRenewalModal.tsx` | Modal de renovação de contrato (migrado de metricas/) |
| `InfluencerSequencePopover.tsx` | Popover com status de sequences |
| `InfluencerCouponPreview.tsx` | Preview de pedidos/receita por cupom |

**Form Modal + Steps** (`components/influencers/forms/`)

| Componente | Responsabilidade |
|---|---|
| `InfluencerFormModal.tsx` | Compositor dos 4 steps com navegação, step indicators, save |
| `InfluencerBasicStep.tsx` | Nome, Instagram, tier, nicho, seguidores |
| `InfluencerCommercialStep.tsx` | Cupom, fee type, valores, datas |
| `InfluencerTrackingStep.tsx` | UTM params, preview URL, notas |
| `InfluencerReviewStep.tsx` | Resumo antes de salvar |

### 14.3 — Hooks de orchestration

| Hook | Localização | O que concentra |
|---|---|---|
| `useMetricsDashboard` | `lib/hooks/useMetricsDashboard.ts` | Tab/period/sync/report state, ads aggregation, yampi aggregation, handlers |
| `usePerformanceDashboard` | `lib/hooks/usePerformanceDashboard.ts` | Period/fetch/goals/sync/insights state, projections, pace, GA4 auto-sync |
| `useInfluencersOps` | `lib/hooks/useInfluencersOps.ts` | View/period/data/modal/renewal/seq/sync state, tier stats, ranking |

### 14.4 — Testes adicionados (GAP 3)

**Composição (9 suites)**

| Suite | O que prova |
|---|---|
| `metrics-client-composition.test.tsx` | MetricsClient < 200 linhas, usa hook, importa subviews, sem lógica inline |
| `metrics-tabs.test.tsx` | MetricsTabs existe e exporta |
| `yampi-metrics-panel.test.tsx` | YampiTopProducts/ByState/ByPayment existem e exportam |
| `performance-dashboard-composition.test.tsx` | Dashboard < 100 linhas, usa hook, importa subviews, sem getPace/GoalsModal inline |
| `performance-goals-panel.test.tsx` | GoalsModal e GaugePanel existem |
| `performance-insights-panel.test.tsx` | InsightsPanel existe |
| `influencers-tab-composition.test.tsx` | Tab < 200 linhas, usa hook, importa subviews, sem tierStats inline |
| `influencers-ranking-view.test.tsx` | RankingView existe |
| `influencer-form-modal.test.tsx` | 4 form steps existem e exportam |

**Rotas (3 suites)**

| Suite | O que prova |
|---|---|
| `performance-routes.test.ts` | performance/metrics e relatorio delegam a lib/, < 50 linhas, usam observability |
| `influencers-routes.test.ts` | 7 rotas delegam a lib/, < max linhas, mutation routes usam observability |
| `metricas-relatorio-route.test.ts` | buildReportPayload, REPORT_SYSTEM_PROMPT, prepareReportCampaigns |

**Fluxo (2 suites)**

| Suite | O que prova |
|---|---|
| `performance-dashboard-flow.test.ts` | Flow completo: resolve period → derive → project → pace → insights |
| `influencers-ops-flow.test.ts` | Flow completo: group orders → compute → tier → rank → attribute |

### 14.5 — Observability de superfície (GAP 3)

**Performance** (todas plugadas):
- `performance_goals_modal_opened` → `PerformanceDashboardClient` ao abrir modal de metas
- `performance_sync_modal_opened` → `SyncModal` ao completar sync
- `performance_insight_clicked` → `PerformanceInsightsPanel` ao expandir insights

**Influencers** (todas plugadas):
- `influencer_form_opened` → `InfluencersTab.openAddModal`
- `influencer_form_submitted` → `InfluencersTab.handleSave`
- `influencer_ranking_view_opened` → `useInfluencersOps.changeView('ranking')`
- `influencer_coupon_preview_opened` → `InfluencerCouponPreview.handlePreview`

### 14.6 — Cobertura total de testes (GAP 1 + 2 + 3)

| Categoria | Suites | Testes |
|---|---|---|
| Constituição (GAP 1) | 1 | 32 |
| Núcleo lib/ (GAP 2) | 6 | 87 |
| Composição (GAP 3) | 9 | ~50 |
| Rotas (GAP 3) | 3 | ~18 |
| Fluxo (GAP 3) | 2 | 2 |
| Pré-existente | 1 | 22 |
| **Total Bloco 3** | **22** | **~211** |
| **Total repo** | **115** | **2321** |

### 14.7 — O que resta para o próximo gap

| Item | Descrição |
|---|---|
| `metricas/page.tsx` | SSR data fetch (205 linhas) poderia usar `lib/performance/db` mais diretamente. |
| Testes E2E | Sem testes que exercitem componentes React com rendering real (jsdom/happy-dom). |
| `InfluencerFormModal.tsx` original | O arquivo original em `metricas/` (477 linhas) ainda existe — o novo compositor em `components/influencers/forms/` é o import primário, mas o antigo não foi removido. |

**Resolvidos desde GAP 3:** `validate.ts` (criado em hardening), `errors.ts` (criado em hardening).

---

## 15. Hardening de Estado e Persistência Operacional (GAP F1)

> Adicionado em 2026-03-23 após execução do GAP F1.

### 15.1 — O que era frágil antes

| Fragilidade | Onde | Impacto |
|---|---|---|
| **Goals/metas em localStorage como verdade** | `usePerformanceDashboard` | Abrir outro dispositivo/sessão perdia metas; limpar cache apagava tudo |
| **SearchParams como fonte dominante** | `useInfluencersOps` | URL governava view a cada render; deep-link sobrescrevia estado local |
| **Sem state model formal** | Ambos hooks | `loading` era boolean; empty/error/stale colapsados em `!data` |
| **Sem distinção de cenários de empty** | Rotas + UI | "Sem dados" era o mesmo para: sem integração, sem pedidos, erro de fetch, provider offline |
| **Stale implícito** | `usePerformanceDashboard` | `isStale` comparava timestamp do localStorage com `10 * 60 * 1000` inline |
| **Sem cooldown de refresh** | Ambos | Cada mudança de período trigava refetch sem cooldown |

### 15.2 — O que saiu de localStorage

| Antes | Depois |
|---|---|
| `goals_${workspaceId}_${year}_${month}` → verdade de metas | `POST /api/performance/goals` → DB (`workspace_performance_goals`) + `cacheGoalsLocally()` como fallback transitório com TTL de 5 min |
| `bl_perf_last_sync_${workspaceId}` → verdade de stale | `getLastSyncTime()`/`setLastSyncTime()` via `lib/performance/persistence.ts` — mesma mecânica, mas encapsulada e com cooldown formal |
| View preference não persistida | `saveViewPreference()`/`loadViewPreference()` via `lib/influencers/persistence.ts` |
| Yampi dismissed não persistido | `setYampiDismissed()`/`isYampiDismissed()` via `lib/influencers/persistence.ts` |

### 15.3 — Como a persistência passou a funcionar

**Goals/Metas:**
1. On mount: cache local lido imediatamente (fallback instantâneo)
2. `GET /api/performance/goals` busca do DB (verdade)
3. Se DB tem dados, sobrescreve cache
4. Save: `POST /api/performance/goals` grava no DB + `cacheGoalsLocally()` atualiza cache
5. Cache tem TTL de 5 min — expirado = ignorado

**View preferences (Influencers):**
- `saveViewPreference()` / `loadViewPreference()` — localStorage como cache de conveniência
- Prioridade no mount: URL on mount > persisted preference > prop default
- Depois do mount: estado local governa, URL é espelho

### 15.4 — State model formal

**Performance** (`lib/performance/state.ts`):
- States: `idle`, `loading`, `ready`, `empty`, `stale`, `error`
- Reasons: `empty_no_data`, `empty_no_integration`, `stale_data`, `fetch_failed`, `provider_unavailable`, `permission_denied`, `invalid_period`, `report_failed`
- `resolvePerformanceState()` — resolve deterministicamente com prioridade (permission > loading > error > integration > stale > empty > ready)

**Influencers** (`lib/influencers/state.ts`):
- States: `idle`, `loading`, `ready`, `empty`, `degraded`, `error`
- Reasons: `empty_no_data`, `empty_no_integration`, `stale_data`, `fetch_failed`, `provider_unavailable`, `permission_denied`, `invalid_period`, `ga4_unavailable`, `yampi_unavailable`
- `resolveInfluencerState()` — resolve deterministicamente, incluindo `degraded` (tem dados mas provider offline)

### 15.5 — Runtime stale/refresh/cooldown

**Performance** (`lib/performance/runtime.ts`):
- `STALE_THRESHOLD_MS` = 10 min
- `REFRESH_COOLDOWN_MS` = 30 seg
- `GA4_SYNC_THRESHOLD_MS` = 6 horas
- `RefreshState` com `lastFetchAt`, `lastSyncAt`, `fetchCount`, `isStale`, `canRefresh`
- `computeStale()`, `canRefreshNow()`, `shouldAutoSyncGa4()`, `markFetched()`, `markSynced()`, `tickRefresh()`

**Influencers** (`lib/influencers/runtime.ts`):
- `STALE_THRESHOLD_MS` = 10 min
- `REFRESH_COOLDOWN_MS` = 15 seg
- `GA4_COOLDOWN_MS` = 1 min
- `InfRefreshState` com `lastFetchAt`, `lastGa4At`, `fetchCount`, `canRefresh`, `canFetchGa4`

### 15.6 — Hooks endurecidos

| Hook | O que mudou |
|---|---|
| `usePerformanceDashboard` | Goals: API-backed (DB truth, cache fallback). State: `PerformanceStatus` derivado (não useState). Runtime: `RefreshState` com cooldown. Zero localStorage direto. |
| `useInfluencersOps` | SearchParams: lidos ONCE no mount, depois estado local governa. State: `InfluencerStatus` derivado. View/yampi: persistidos via `lib/influencers/persistence.ts`. Runtime: `InfRefreshState`. |
| `useMetricsDashboard` | `effectiveTab` derivado (não useState+effect). URL tab lido uma vez. |

### 15.7 — Testes adicionados (GAP F1)

| Suite | Testes | O que prova |
|---|---|---|
| `performance-state-runtime.test.ts` | 18 | State model: todos os cenários idle→ready→empty→stale→error + runtime cooldown/stale |
| `influencers-state-runtime.test.ts` | 14 | State model: loading→ready→empty→degraded→error + runtime GA4/refresh |
| `performance-goals-persistence.test.ts` | 7 | Goals: API-backed, cache fallback, zero localStorage direto no hook |
| `influencers-view-state.test.ts` | 6 | SearchParams demoted, view persisted, status derived |
| `performance-error-states.test.ts` | 5 | Error taxonomy + state model distinções |
| `influencers-error-states.test.ts` | 4 | Error taxonomy + empty≠degraded≠error |
| `metricas-relatorio-fallback.test.ts` | 6 | Auth/input/Anthropic errors + try/catch + timing |
| **Total GAP F1** | **60** | — |

### 15.8 — Observability de estado

**Performance**: `performance_state_entered`, `performance_stale_detected`, `performance_error_surface_rendered`, `performance_goals_persisted`

**Influencers**: `influencers_state_entered`, `influencers_error_surface_rendered`, `influencers_empty_surface_rendered`, `influencers_runtime_recovered`

### 15.9 — Cobertura total de testes (GAP 1 + 2 + 3 + F1)

| Categoria | Suites | Testes |
|---|---|---|
| Constituição (GAP 1) | 1 | 32 |
| Núcleo lib/ (GAP 2) | 6 | 87 |
| Composição (GAP 3) | 9 | ~50 |
| Rotas (GAP 3 + hardening) | 3 | ~25 |
| Fluxo (GAP 3 + hardening) | 4 | ~15 |
| State + Runtime (GAP F1) | 2 | 32 |
| Persistência + Error (GAP F1) | 5 | 28 |
| Validação estrutural | 1 | 7 |
| Pré-existente | 1 | 22 |
| **Total Bloco 3** | **32** | **~298** |
| **Total repo** | **124** | **2417** |

### 15.10 — O que resta para o próximo gap funcional

| Item | Descrição |
|---|---|
| Tabela `workspace_performance_goals` | A rota e persistence layer estão prontos, mas a migration SQL para criar a tabela no Supabase precisa ser executada em produção. |
| Surface rendering condicional por state | Os hooks expõem `status.state` e `status.reason`, mas a UI ainda não renderiza componentes diferentes para cada estado (ex: `<EmptyNoIntegration />` vs `<StaleDataBanner />`). |
| Testes E2E com rendering | Sem testes jsdom/happy-dom que montem componentes React. |
| `metricas/page.tsx` SSR | Fetch de dados do server poderia usar persistence layer. |

---

## 16. Resiliência a Dependências Externas e Degradação Controlada (GAP F2)

> Adicionado em 2026-03-23 após execução do GAP F2.

### 16.1 — Dependências externas críticas do Bloco 3

| Dependência | Domínio | Uso |
|---|---|---|
| `supabase_metrics_rpc` | Performance | RPC para métricas agregadas |
| `supabase_ads_metrics` | Performance | Tabela ads_metrics |
| `supabase_yampi_metrics` | Performance | Tabela yampi_metrics |
| `supabase_yampi_orders` | Performance | Tabela yampi_orders |
| `anthropic_report` | Performance | Geração de relatório narrativo IA |
| `ga4_attribution` | Performance + Influencers | Sessões e conversões por UTM |
| `workspace_integrations` | Ambos | Tabela de integrações do workspace |
| `yampi_coupon_api` | Influencers | API Yampi para criar cupons |
| `yampi_orders_data` | Influencers | Pedidos por cupom via Yampi |

### 16.2 — Readiness model

Cada dependência tem estado explícito: `ready`, `degraded`, `unavailable`, `not_configured`, `unauthorized`, `stale`.

**Performance** (`lib/performance/dependencies.ts`):
- `createPerfDependencySnapshot()` — 7 deps, estado inicial `ready`
- `checkAnthropicReady()` — verifica `ANTHROPIC_API_KEY`
- `checkGa4Ready(integration)` — verifica `has_ga4` + `access_token`
- `checkFlowReadiness(flow, required, optional)` — resolve `canProceed`, `degraded`, `blockers`, `warnings`

**Influencers** (`lib/influencers/dependencies.ts`):
- `createInfDependencySnapshot()` — 4 deps
- `checkYampiReady(alias, connected)` — verifica alias + integração
- `checkYampiOrdersReady(connected)` — verifica Yampi para pedidos
- `checkInfGa4Ready(hasGa4, hasToken)` — verifica GA4 para atribuição

### 16.3 — Degradação do relatório IA (Anthropic)

| Cenário | O que acontece |
|---|---|
| `ANTHROPIC_API_KEY` ausente | `checkAnthropicReady()` → `not_configured` → fallback quantitativo |
| API call falha (timeout/500) | Catch → `generateFallbackReport()` → resumo markdown sem LLM |
| API responde mas sem texto | Fallback automático com reason `empty_response` |
| Input sem dados (spend=0, revenue=0) | `PERF_DATA_005_REPORT_INPUT` → 400 com envelope formal |

Fallback: `generateFallbackReport()` produz tabela markdown com investimento, receita, ROAS, conversões, CPA, e top 5 campanhas.

### 16.4 — Degradação do GA4 Attribution

| Cenário | Código | Retryable |
|---|---|---|
| GA4 não configurado | `INF-DATA-006` | Não |
| Token ausente/expirado | `INF-DATA-007` | Sim |
| API GA4 fora | `INF-DATA-008` | Sim |
| Sem UTM sources | Retorna `{ attribution: [] }` sem erro | — |

### 16.5 — Degradação do Yampi (coupon/orders)

| Cenário | Código | Retryable |
|---|---|---|
| Yampi não conectada | `INF-DATA-009` | Não |
| Alias não resolvido | `INF-DATA-010` | Sim |
| Erro de rede Yampi | `INF-DATA-011` | Sim |
| Criação de cupom falhou | `INF-DATA-003` | Sim |

### 16.6 — Block3ErrorEnvelope

```typescript
type Block3ErrorEnvelope = {
  ok: false
  domain: 'performance' | 'influencers'
  code: string
  reason_code: string
  message: string
  dependency?: string
  retryable: boolean
  degraded: boolean
}
```

Usado em: `perfEnvelopeResponse()`, `infEnvelopeResponse()`, rotas de relatório, GA4 e coupon.

### 16.7 — Hooks com dependency gating

| Hook | `depReady` exposto | Gating |
|---|---|---|
| `usePerformanceDashboard` | `ga4`, `anthropic`, `hasIntegrations`, `canGenerateReport`, `canSyncGa4` | Relatório IA só disparável se `canGenerateReport` |
| `useInfluencersOps` | `yampi`, `ga4`, `canCreateCoupon`, `canFetchAttribution`, `canPreviewOrders` | Coupon/preview bloqueados sem Yampi |
| `useMetricsDashboard` | (herda via integrations) | Sync bloqueado sem integração |

### 16.8 — Observability de degradação

**Performance**: `performance_dependency_unavailable`, `performance_dependency_degraded`, `performance_report_fallback_used`, `performance_runtime_stale_fallback_used`

**Influencers**: `influencers_dependency_unavailable`, `influencers_dependency_degraded`, `influencers_ga4_fallback_used`, `influencers_yampi_operation_blocked`

### 16.9 — Testes de degradação adicionados

| Suite | Testes | O que prova |
|---|---|---|
| `performance-anthropic-degradation.test.ts` | 9 | checkAnthropicReady, fallback report, envelope shape |
| `performance-rpc-degradation.test.ts` | 6 | Flow readiness com RPC unavailable/stale, runtime recovery |
| `influencers-ga4-degradation.test.ts` | 7 | checkInfGa4Ready 3 estados, flow blocking, envelope |
| `influencers-yampi-degradation.test.ts` | 9 | checkYampiReady 3 estados, orders ready, flow blocking, state model |
| `block3-dependency-readiness.test.ts` | 10 | Snapshots, flow readiness combos, observability events |
| **Total GAP F2** | **41** | — |

### 16.10 — O que resta para o próximo gap funcional

| Item | Descrição |
|---|---|
| Retry automático com backoff | `retryable` flags estão definidas, mas retry automático com exponential backoff ainda não implementado nos hooks |
| Surface rendering por dependency state | Hooks expõem `depReady`, mas a UI ainda não renderiza banners condicionais por dependência |
| Health check endpoint | Não existe `/api/health/block3` que rode readiness checks de todas as deps de uma vez |

---

## 17. Integridade Transacional, Idempotência e Consistência Operacional (GAP F3)

> Adicionado em 2026-03-23 após execução do GAP F3.

### 17.1 — Mutation State Model

Modelo formal de estado para ações mutáveis (`lib/shared/mutation.ts`):

**Fases:** `idle` → `submitting` → `succeeded` | `failed` | `retryable_failure` | `rolled_back` | `blocked`

**Regras:**
- Double submit enquanto `submitting` → `blocked` (não duplica)
- `canSubmit()` retorna `true` apenas em: `idle`, `succeeded`, `failed`, `rolled_back`, `retryable_failure`
- Cada mutação carrega `operationId` único + contador de `attempts`

### 17.2 — Idempotência

Camada de idempotência por conteúdo (`lib/shared/mutation.ts`):

- `idempotencyKey(domain, action, workspaceId, contentHash)` → chave determinística
- `contentHash(data)` → hash simples do payload JSON
- `checkIdempotent(key)` → retorna resultado cacheado ou null
- `recordOperation(key, result)` → registra resultado com TTL de 60s
- Replay detectado → `idempotent_replay: true` no envelope

### 17.3 — Mutation Envelope

```typescript
type Block3MutationResult<T> =
  | { ok: true; operation_id: string; idempotent_replay: boolean; state: 'succeeded'; data?: T; warnings?: string[] }
  | { ok: false; operation_id: string; state: 'failed' | 'blocked' | 'retryable_failure'; code: string; reason_code: string; message: string; retryable: boolean; rolled_back: boolean }
```

Helpers: `mutationSuccess()`, `mutationFailure()`, `mutationBlocked()`

### 17.4 — Mutation Services

| Serviço | Arquivo | Operação | Idempotência |
|---|---|---|---|
| `saveGoalsMutation` | `lib/performance/mutations.ts` | POST /api/performance/goals | Por content hash |
| `triggerSyncMutation` | `lib/performance/mutations.ts` | POST /api/integrations/*/sync | Sem (ação é naturalmente idempotente) |
| `saveInfluencerMutation` | `lib/influencers/mutations.ts` | POST/PUT /api/influencers | Por content hash |
| `createCouponMutation` | `lib/influencers/mutations.ts` | POST /api/influencers/create-coupon | Por coupon_code + discount |
| `saveSequencesMutation` | `lib/influencers/mutations.ts` | POST /api/influencers/sequences | Por influencer_id + count |
| `saveRenewalMutation` | `lib/influencers/mutations.ts` | POST/PATCH /api/influencers/renewals | Por content hash |

### 17.5 — Rollback policy

| Operação | Optimistic? | Rollback se falhar? |
|---|---|---|
| Save goals | Sim (UI + cache imediato) | Sim (restaura prevGoalsRef, invalida cache) |
| Save influencer | Não (espera resposta) | N/A |
| Create coupon | Não | N/A |
| Save sequences | Não | N/A |
| Save renewal | Não | N/A |

### 17.6 — Hooks endurecidos

| Hook | Mutation state | Double submit | Observability |
|---|---|---|---|
| `usePerformanceDashboard` | `goalsMutation: MutationState` | `canSubmit(goalsMutation)` bloqueia | 6 eventos (started/succeeded/failed/replayed/blocked/rolled_back) |
| `useInfluencersOps` | `saveMutation: MutationState` + `canSave` | `canSave` exposto para superfície | Eventos via INF_MUTATION_EVENTS |

### 17.7 — Superfícies

| Superfície | Proteção |
|---|---|
| `InfluencersTab` | `handleSave` checa `d.canSave` → toast "Operação em andamento" se bloqueado |
| `PerformanceDashboardClient` | `persistGoals` checa `canSubmit(goalsMutation)` → log blocked event se bloqueado |
| `MetricsClient` | `handleReport` já gatado por `reportFlow.canProceed` |

### 17.8 — Testes

| Suite | Testes | O que prova |
|---|---|---|
| `mutation-state-idempotency.test.ts` | 30+ | Estado formal (9), envelopes (4), idempotência (8), services (2), hooks (2), superfícies (2), observability (2) |

### 17.9 — O que resta para o próximo gap funcional

| Item | Descrição |
|---|---|
| Server-side idempotency | Idempotência atual é client-side (in-memory). Server-side via DB table `mutation_receipts` seria mais robusto |
| Exponential backoff | `retryable_failure` está modelado mas retry automático com backoff não implementado |
| Concurrency control | Versioning (optimistic locking) nas tabelas de goals/influencers para detectar conflitos de atualização |
