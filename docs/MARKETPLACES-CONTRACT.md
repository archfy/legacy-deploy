# Constituição Interna do Bloco de Marketplaces / Consolidação Operacional

> **Verdade central do subsistema de marketplaces do BrandLegacy.**
> Todo código, UI, API ou componente que referencia marketplaces DEVE derivar deste contrato.
> A implementação canônica está em `lib/marketplaces/`.

---

## §1 Catálogo Oficial de Marketplaces

| marketplace_id | display_name  | data_mode     | integration_provider | icon |
|----------------|---------------|---------------|----------------------|------|
| `mercadolivre` | Mercado Livre | `auto`        | `mercadolivre`       | ML   |
| `shopee`       | Shopee        | `coming_soon` | —                    | SP   |
| `magalu`       | Magalu        | `coming_soon` | —                    | MG   |
| `netshoes`     | Netshoes      | `coming_soon` | —                    | NS   |
| `tiktok_shop`  | TikTok Shop   | `manual`      | —                    | TK   |

**5 marketplaces oficiais. Zero tolerância para marketplaces inventados ou omitidos.**

Single source of truth: `MARKETPLACE_REGISTRY` em `lib/marketplaces/marketplace-registry.ts`.

---

## §2 Modos de Dados

Cada marketplace tem exatamente um `DataMode` que define como os dados entram no sistema.

| Modo          | Significado                                                                 |
|---------------|-----------------------------------------------------------------------------|
| `auto`        | Dados sincronizados automaticamente via integração do Bloco 1               |
| `manual`      | Dados inseridos manualmente pelo usuário (sem plano de integração no curto prazo) |
| `coming_soon` | Dados inseridos manualmente, com integração automática planejada             |

### Regras

- Um marketplace `auto` DEVE ter `integration_provider` preenchido e esse provider DEVE existir em `PROVIDER_IDS` do Bloco 1.
- Um marketplace `coming_soon` DEVE ter correspondente em `COMING_SOON_PROVIDERS` do Bloco 1.
- Um marketplace `manual` NÃO tem correspondente em nenhuma lista do Bloco 1.
- `coming_soon` e `manual` aceita dados via `manual-entry` e `manual-costs` routes.

---

## §3 Subdomínios de Dados

O bloco opera sobre 6 subdomínios:

| Subdomínio     | O que contém                                                      | Tabela(s)                          |
|----------------|-------------------------------------------------------------------|------------------------------------|
| `orders`       | Pedidos, receita bruta, ticket médio, unidades vendidas           | `ml_orders`, `marketplace_manual_metrics` |
| `inventory`    | Estoque, SKUs, saúde de anúncios, tipos de listagem              | `ml_inventory`                     |
| `costs`        | Comissões, frete, custos manuais (ads, fulfillment, devoluções)   | `ml_orders` (auto), `ml_manual_costs` (manual) |
| `tax_config`   | Configuração fiscal por marketplace (% imposto, % frete)          | `workspaces.marketplace_tax_config` (JSONB) |
| `claims`       | Reclamações, disputas, devoluções                                 | `ml_claims`                        |
| `consolidated` | Visão agregada multi-marketplace (computed, não armazenado)       | —                                  |

---

## §4 Matriz Marketplace × Subdomínio

Cada célula indica como o dado é obtido: `auto` (sync Block 1), `manual` (input do usuário), `computed` (derivado), `none` (não aplicável).

| Marketplace    | orders | inventory | costs  | tax_config | claims | consolidated |
|----------------|:------:|:---------:|:------:|:----------:|:------:|:------------:|
| mercadolivre   | auto   | auto      | auto   | none       | auto   | computed     |
| shopee         | manual | none      | manual | manual     | none   | computed     |
| magalu         | manual | none      | manual | manual     | none   | computed     |
| netshoes       | manual | none      | manual | manual     | none   | computed     |
| tiktok_shop    | manual | none      | manual | manual     | none   | computed     |

**30 células (5×6). Nenhuma indefinida.**

### Por que ML não tem `tax_config`

As taxas do Mercado Livre (comissão, frete) são computadas automaticamente pela API e já estão em `ml_orders.ml_commission` e `ml_orders.frete_custo`. Configuração manual de % é desnecessária e geraria conflito com os valores reais.

---

## §5 Health Model

Avalia a confiabilidade dos dados para cada marketplace. Responde: "posso confiar nos números do dashboard consolidado?"

### Estados

| Status  | Significado                                                    |
|---------|----------------------------------------------------------------|
| `fresh` | Dados atualizados dentro do threshold (auto: 24h, manual: 7d) |
| `stale` | Dados existem mas são mais antigos que o threshold             |
| `empty` | Nenhum dado encontrado para este subdomínio                    |
| `error` | Integração conectada mas sync está falhando                    |

### Thresholds

| DataMode  | Threshold |
|-----------|-----------|
| `auto`    | 24 horas  |
| `manual`  | 7 dias    |
| `computed`| sempre fresh (se inputs forem fresh) |

### Cálculo

1. Para cada subdomínio ativo (não `none`, não `computed`): avalia freshness
2. `completeness` = subdomínios fresh / total de subdomínios ativos
3. Status geral = pior status entre subdomínios (error > empty > stale > fresh)

Implementação: `computeMarketplaceHealth()` em `lib/marketplaces/health-model.ts`.

---

## §6 Relação com o Bloco 1 (Integrações)

```
                  ┌──────────────────────┐
                  │  BLOCO 1             │
                  │  Integrações         │
                  │                      │
                  │  PROVIDER_REGISTRY   │──── meta_ads, google_ads, ga4,
                  │  (6 providers)       │     shopify, yampi, mercadolivre
                  │                      │
                  │  COMING_SOON_PROVIDERS│──── shopee, magalu, netshoes
                  └──────────┬───────────┘
                             │
                             │ integration_provider
                             │
                  ┌──────────▼───────────┐
                  │  BLOCO 2             │
                  │  Marketplaces        │
                  │                      │
                  │  MARKETPLACE_REGISTRY│──── mercadolivre (auto),
                  │  (5 marketplaces)    │     shopee, magalu, netshoes (coming_soon),
                  │                      │     tiktok_shop (manual)
                  └──────────────────────┘
```

### Regras de vínculo

1. `mercadolivre` no Bloco 2 se conecta a `mercadolivre` no Bloco 1 via `integration_provider: 'mercadolivre'`
2. `shopee`, `magalu`, `netshoes` no Bloco 2 estão em `COMING_SOON_PROVIDERS` do Bloco 1
3. `tiktok_shop` no Bloco 2 não tem correspondente no Bloco 1 (manual-only)
4. Bloco 2 NÃO importa `PROVIDER_REGISTRY` do Bloco 1 — é self-contained
5. O vínculo formal é testado em `marketplace-constitution.test.ts`

---

## §7 API Routes

### 7.1 Leitura (GET)

| Rota                                 | Método | O que faz                                  | Auth         |
|--------------------------------------|--------|--------------------------------------------|--------------|
| `/api/marketplaces/consolidated`     | GET    | Agrega todos os marketplaces + health      | workspace    |
| `/api/marketplaces/inventory`        | GET    | Lista itens `ml_inventory`                 | workspace    |
| `/api/marketplaces/manual-costs`     | GET    | Custos manuais ML por período              | workspace    |
| `/api/marketplaces/tax-config`       | GET    | Configuração fiscal por marketplace        | workspace    |

### 7.2 Escrita (POST/PUT)

| Rota                                 | Método | Schema Zod                  | Permissão                    |
|--------------------------------------|--------|-----------------------------|------------------------------|
| `/api/marketplaces/orders`           | POST   | `marketplaceOrders`         | workspace                    |
| `/api/marketplaces/manual-entry`     | POST   | `manualEntrySchema` (local) | `checkPermission('marketplaces')` |
| `/api/marketplaces/manual-costs`     | POST   | `marketplaceManualCosts`    | `checkPermission('marketplaces')` |
| `/api/marketplaces/tax-config`       | PUT    | `marketplaceTaxConfig`      | `checkPermission('marketplaces')` |

### 7.3 Validação

Toda rota de escrita usa `parseBody(req, schema)` com schemas Zod definidos em `lib/api-schemas.ts`. Payload inválido retorna 400 com mensagens de erro do Zod.

### 7.4 onConflict

| Rota           | Colunas de conflito             | Efeito                          |
|----------------|---------------------------------|---------------------------------|
| manual-entry   | `workspace_id,marketplace,date` | Atualiza row existente          |
| manual-costs   | `workspace_id,month`            | Atualiza custos do mês          |

---

## §8 Type Safety

### Typed DB Layer (`lib/marketplaces/db.ts`)

O único type cast do bloco está concentrado em `db.ts`:

```
createAdminClient() → as unknown as BroadClient → typed functions
```

| Função                | Retorno tipado               | Usada por            |
|-----------------------|------------------------------|----------------------|
| `fetchMlMetrics()`    | `MlMetricsResult`            | consolidated, orders |
| `fetchMlTopProducts()`| `MlTopProductResult[]`       | orders               |
| `fetchManualMetrics()`| `MarketplaceManualMetricRow[]`| consolidated        |
| `fetchTaxConfig()`    | `MarketplaceTaxConfig`       | consolidated         |

**Zero `as any` em todas as 6 routes.**

---

## §9 Tax Config — Propagação

Quando o usuário altera taxas via `tax-config PUT`:

1. Atualiza `workspaces.marketplace_tax_config` (JSONB)
2. Propaga para `marketplace_manual_metrics` do **mês corrente** (`date >= YYYY-MM-01`)
3. Meses anteriores **NÃO** são alterados (snapshot fiscal)

Isso significa que corrigir uma taxa retro a 3 meses requer edição manual dos dados antigos. Essa é uma decisão intencional: métricas históricas refletem a taxa vigente na época.

---

## §10 Computação de Receita Líquida

### ML (auto)

```
total_net = revenue - ml_commission - frete_custo
```

Calculado no banco via RPC `get_ml_metrics`. Exclui pedidos `cancelled`/`refunded`.

Custos manuais (ads, fulfillment, devoluções) são somados client-side:

```
vendasLiquidas = total_revenue - total_fees - totalManualCosts
```

Onde `total_fees = ml_commission + frete_custo` (já contabilizado no `total_net` do RPC).

### Manual (shopee, magalu, etc.)

```
netRevenue = revenue - taxCost - shippingCost - adsInvestment - otherCosts
taxCost    = revenue × (tax_rate_percent / 100)
shippingCost = revenue × (shipping_rate_percent / 100)
```

---

## §11 UI Architecture

```
MarketplacesClient.tsx  (398 linhas — orchestrator)
├── marketplace-ui-types.ts   (90 linhas — types + constants)
├── MlVendasView.tsx           (205 linhas — tab vendas)
│   ├── KPIs, Custos, Resultado, Top 10, Claims
│   └── imports MarketplaceComponents
├── MlEstoqueView.tsx          (150 linhas — tab estoque)
│   ├── Sync, Alerts, SKU Table
│   └── imports MarketplaceComponents
└── MarketplaceComponents.tsx  (255 linhas — 11 sub-componentes)
    ├── SectionTitle, KPICard, InfoTooltip, SourceBadge
    ├── AutoCostCard, ManualCostCard, TotalCostCard
    ├── SortableHeader, ListingTypeBadge, HealthBar
    └── ResultCard
```

`MarketplaceConsolidated.tsx` (dashboard) é um componente separado em `components/dashboard/` que consome `/api/marketplaces/consolidated`.

---

## §12 Shared Utilities (`lib/marketplaces/utils.ts`)

| Função                     | O que faz                                     |
|----------------------------|-----------------------------------------------|
| `toYMD(date)`              | Formata Date como `YYYY-MM-DD` em São Paulo   |
| `getConsolidatedDateRange(period)` | Retorna `{date_from, date_to}` para 4 períodos |
| `formatBRL(number)`        | Formata como moeda brasileira (R$ X.XXX,XX)   |

Definidas uma vez. Importadas por 3 arquivos que antes tinham cópias locais divergentes.

---

## §13 Arquivos do Bloco

### Constitution (`lib/marketplaces/`)

| Arquivo                    | Linhas | Função                                        |
|----------------------------|--------|-----------------------------------------------|
| `types.ts`                 | ~110   | Axiomas MK₁–MK₆: IDs, modes, subdomains, capabilities, health |
| `marketplace-registry.ts`  | ~185   | Single source of truth: 5 entries + derived exports |
| `capabilities.ts`          | ~45    | Matriz 5×6 + query functions                  |
| `health-model.ts`          | ~115   | Freshness assessment + overall health computation |
| `db.ts`                    | ~120   | Typed Supabase helpers (concentrated cast)     |
| `utils.ts`                 | ~35    | Shared utilities (toYMD, formatBRL, getConsolidatedDateRange) |
| `validate.ts`              | ~95    | 50+ structural checks at test time            |

### API Routes (`app/api/marketplaces/`)

| Arquivo            | Método | Linhas | Schema Zod |
|--------------------|--------|--------|------------|
| `consolidated`     | GET    | ~120   | —          |
| `orders`           | POST   | ~30    | ✅         |
| `manual-entry`     | POST   | ~65    | ✅         |
| `manual-costs`     | GET+POST| ~80   | ✅ (POST)  |
| `tax-config`       | GET+PUT | ~75   | ✅ (PUT)   |
| `inventory`        | GET    | ~25    | —          |

### Tests

| Arquivo                            | Tests | O que prova                                    |
|------------------------------------|-------|------------------------------------------------|
| `marketplace-constitution.test.ts` | 40    | Registry, capabilities, health, auto/manual policy, Block 1 relationship |
| `marketplace-conformance.test.ts`  | 26+   | No hardcoded lists, shared utils, Zod validation, permissions, onConflict, constitution governs runtime, type safety, UI decomposition |

---

## §14 Adicionar um Marketplace Novo

### Caso: marketplace manual (ex: Amazon)

1. Adicionar `'amazon'` em `MARKETPLACE_IDS` (`lib/marketplaces/types.ts`)
2. Adicionar entry em `MARKETPLACE_REGISTRY` (`lib/marketplaces/marketplace-registry.ts`)
3. Definir capabilities (provavelmente `orders: 'manual', inventory: 'none', ...`)
4. Rodar `vitest` — os testes de validação apontarão qualquer inconsistência
5. A UI, API routes e consolidated derivam do registry automaticamente

### Caso: marketplace coming_soon → auto (ex: Shopee ganha integração)

1. Mudar `data_mode: 'auto'` na entry do registry
2. Preencher `integration_provider: 'shopee'`
3. Adicionar `auto_orders`, `auto_inventory` etc. em `tables`
4. Adicionar RPCs se houver
5. Ajustar capabilities: `orders: 'auto'`, `inventory: 'auto'`, etc.
6. Criar provider `shopee` no Bloco 1 (`PROVIDER_REGISTRY`)
7. Remover de `COMING_SOON_PROVIDERS` no Bloco 1

---

## §15 Invariantes (nunca podem ser violados)

1. **Todo marketplace ID no código DEVE existir em `MARKETPLACE_IDS`**
2. **Toda lista de marketplaces no runtime DEVE derivar do registry** — zero arrays hardcoded
3. **Todo POST/PUT DEVE ter schema Zod** — zero `req.json()` direto
4. **Toda rota de escrita DEVE chamar `checkPermission`**
5. **Zero `as any` em routes** — casts concentrados em `db.ts`
6. **`onConflict` DEVE usar nomes de colunas** — nunca expressões JavaScript
7. **Auto marketplace DEVE ter `integration_provider`** que existe no Bloco 1
8. **`consolidated` DEVE ser `computed`** para todos os marketplaces
9. **Health model DEVE ser consultado** pelo endpoint consolidated
10. **Shared utils DEVEM ser importados** — zero cópias locais de `toYMD`/`formatBRL`
