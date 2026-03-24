# Constituição Interna do Bloco de Integrações

> **Verdade central do subsistema de integrações do BrandLegacy.**
> Todo código, UI, cron ou suporte que referencia integrações DEVE derivar deste contrato.

---

## §1 Catálogo Oficial de Provedores

| provider_id    | display_name        | auth_method | data_tables                                                              |
|----------------|---------------------|-------------|--------------------------------------------------------------------------|
| `meta_ads`     | Meta Ads            | `oauth`     | `ads_metrics`                                                            |
| `google_ads`   | Google Ads          | `oauth`     | `ads_metrics`                                                            |
| `ga4`          | Google Analytics 4  | `oauth`     | `ga4_metrics`                                                    |
| `shopify`      | Shopify             | `token`     | `ecommerce_metrics`                                                      |
| `yampi`        | Yampi               | `api_key`   | `yampi_orders`, `yampi_metrics`                                          |
| `mercadolivre` | Mercado Livre       | `oauth`     | `ml_orders`, `ml_items`, `ml_inventory`, `ml_claims`, `ml_finance_operations`, `ml_finances` |

**6 provedores oficiais. Zero tolerância para provedores inventados ou omitidos.**

---

## §2 Capacidades Obrigatórias

Toda integração DEVE possuir as 4 capacidades abaixo:

| Capacidade     | Descrição                                          |
|----------------|----------------------------------------------------|
| `connect`      | Iniciar conexão com o provedor                     |
| `disconnect`   | Desconectar provedor e executar cleanup             |
| `status_read`  | Ler status/health atual da integração               |
| `sync`         | Sincronizar dados do provedor para tabelas locais   |

---

## §3 Capacidades Opcionais

| Capacidade        | Descrição                                                |
|-------------------|----------------------------------------------------------|
| `oauth_callback`  | Receber callback OAuth após autorização                  |
| `account_select`  | Selecionar conta (ad account, MCC customer)              |
| `property_select` | Selecionar propriedade (GA4 property)                    |
| `webhook_ingest`  | Receber dados via webhook do provedor                    |
| `aggregate`       | Agregar dados brutos em métricas consolidadas            |
| `diagnostics`     | Executar diagnóstico de saúde do provedor                |
| `backfill`        | Importar dados históricos retroativamente                |
| `inventory_sync`  | Sincronizar inventário/estoque                           |
| `finance_sync`    | Sincronizar dados financeiros (taxas, comissões, repasses)|
| `claims_sync`     | Sincronizar reclamações/disputas                         |

---

## §4 Matriz Provedor × Capacidade

| Provider       | connect | disconnect | status_read | sync | oauth_callback | account_select | property_select | webhook_ingest | aggregate | diagnostics | backfill | inventory_sync | finance_sync | claims_sync |
|----------------|:-------:|:----------:|:-----------:|:----:|:--------------:|:--------------:|:---------------:|:--------------:|:---------:|:-----------:|:--------:|:--------------:|:------------:|:-----------:|
| meta_ads       |    ✅   |     ✅     |      ✅     |  ✅  |       ✅       |       ✅       |        ❌       |       ❌       |     ❌    |      ❌     |    ❌    |       ❌       |      ❌      |     ❌      |
| google_ads     |    ✅   |     ✅     |      ✅     |  ✅  |       ✅       |       ✅       |        ❌       |       ❌       |     ❌    |      ❌     |    ❌    |       ❌       |      ❌      |     ❌      |
| ga4            |    ✅   |     ✅     |      ✅     |  ✅  |       ✅       |       ❌       |        ✅       |       ❌       |     ❌    |      ❌     |    ❌    |       ❌       |      ❌      |     ❌      |
| shopify        |    ✅   |     ✅     |      ✅     |  ✅  |       ❌       |       ❌       |        ❌       |       ❌       |     ❌    |      ❌     |    ❌    |       ❌       |      ❌      |     ❌      |
| yampi          |    ✅   |     ✅     |      ✅     |  ✅  |       ❌       |       ❌       |        ❌       |       ✅       |     ✅    |      ✅     |    ❌    |       ❌       |      ❌      |     ❌      |
| mercadolivre   |    ✅   |     ✅     |      ✅     |  ✅  |       ✅       |       ❌       |        ❌       |       ✅       |     ❌    |      ❌     |    ✅    |       ✅       |      ✅      |     ✅      |

---

## §5 Status / Health Model

Enum único de 10 estados. UI, cron, backend e suporte DEVEM usar exclusivamente estes valores.

| Status                  | Label                               | Severity  | Descrição                                                                  |
|-------------------------|-------------------------------------|-----------|---------------------------------------------------------------------------|
| `not_connected`         | Não conectado                       | neutral   | Integração ainda não foi configurada                                      |
| `connected_unconfigured`| Conectado — aguardando configuração | info      | OAuth autorizado, falta selecionar conta/propriedade                       |
| `connected_ready`       | Conectado — pronto                  | success   | Integração autorizada e configurada, pronta para sync                      |
| `token_expired`         | Token expirado                      | error     | Token de acesso expirou e não foi possível renovar                         |
| `sync_in_progress`      | Sincronizando                       | info      | Sincronização em andamento                                                 |
| `sync_ok`               | Sincronizado                        | success   | Última sincronização concluída com sucesso                                 |
| `sync_error_transient`  | Erro temporário de sync             | warning   | Falha temporária (rate limit, timeout)                                     |
| `sync_error_permanent`  | Erro permanente de sync             | error     | Falha persistente (credencial inválida, permissão revogada)                |
| `webhook_only`          | Apenas webhook                      | info      | Operando apenas via webhooks, sem sync ativo                               |
| `disabled`              | Desativado                          | neutral   | Desativado pelo usuário                                                    |

---

## §6 Lifecycle Canônico

9 fases, da conexão ao desligamento:

```
connect → callback/authorize → configure → ready → sync → diagnose → backfill → disconnect → reconnect
   │                                                                                              │
   └──────────────────────────────────────────────────────────────────────────────────────────────┘
```

| # | Fase               | O que acontece                                                                   | Status antes          | Status depois           |
|---|--------------------|----------------------------------------------------------------------------------|-----------------------|-------------------------|
| 1 | `connect`          | Cria registro. OAuth redireciona. Token/API key salva direto.                    | `not_connected`       | `connected_unconfigured`|
| 2 | `callback_authorize`| Troca code por tokens. Skip se não-OAuth.                                       | `connected_unconfigured` | `connected_unconfigured` |
| 3 | `configure`        | Seleciona conta/propriedade. Skip se não aplicável.                              | `connected_unconfigured` | `connected_ready`     |
| 4 | `ready`            | Confirmação de que connect+configure completaram.                                | `connected_ready`     | `connected_ready`       |
| 5 | `sync`             | Pull/push de dados para data_tables.                                             | `connected_ready`     | `sync_ok`               |
| 6 | `diagnose`         | Valida token, testa endpoint, verifica permissões.                               | `sync_ok`             | `sync_ok`               |
| 7 | `backfill`         | Importação retroativa (se provedor tem capacidade).                              | `sync_ok`             | `sync_ok`               |
| 8 | `disconnect`       | Executa cleanup policy.                                                          | *qualquer*            | `not_connected`         |
| 9 | `reconnect`        | Novo ciclo de connect. Dados históricos preservados permanecem.                  | `not_connected`       | `connected_unconfigured`|

---

## §7 Cleanup Policy

### Regras gerais

- **delete**: dado é removido permanentemente
- **preserve**: dado permanece intacto
- **invalidate**: token/credencial é marcado como inválido
- **keep_as_history**: dado é preservado como registro histórico (não é atualizado)

### Por provedor

#### meta_ads
| Target                  | Ação         |
|-------------------------|--------------|
| workspace_integrations  | delete       |
| ads_metrics             | delete       |
| access_token            | invalidate   |
| refresh_token           | invalidate   |
**Reconnect**: requer nova autorização OAuth. Métricas re-sincronizadas da API.

#### google_ads
| Target                  | Ação         |
|-------------------------|--------------|
| workspace_integrations  | delete       |
| ads_metrics             | delete       |
| access_token            | invalidate   |
| refresh_token           | invalidate   |
**Reconnect**: requer nova autorização OAuth. Métricas re-sincronizadas da API.

#### ga4
| Target                  | Ação         |
|-------------------------|--------------|
| workspace_integrations  | delete       |
| ga4_metrics     | delete       |
| access_token            | invalidate   |
**Reconnect**: requer nova autorização. Métricas re-sincronizadas da GA4 API.

#### shopify
| Target                  | Ação         |
|-------------------------|--------------|
| workspace_integrations  | delete       |
| ecommerce_metrics       | delete       |
| access_token            | invalidate   |
**Reconnect**: requer novo token Admin API. Métricas re-sincronizadas.

#### yampi
| Target                  | Ação              |
|-------------------------|-------------------|
| workspace_integrations  | delete            |
| yampi_orders            | keep_as_history   |
| yampi_metrics           | delete            |
| api credentials         | preserve (env)    |
**Reconnect**: NÃO requer nova autorização (env-based). Pedidos históricos preservados.

#### mercadolivre
| Target                  | Ação              |
|-------------------------|-------------------|
| workspace_integrations  | delete            |
| ml_orders               | keep_as_history   |
| ml_items                | keep_as_history   |
| ml_inventory            | delete            |
| ml_claims               | keep_as_history   |
| ml_finance_operations   | keep_as_history   |
| ml_finances             | keep_as_history   |
| access_token            | invalidate        |
| refresh_token           | invalidate        |
**Reconnect**: requer nova autorização OAuth. Dados históricos (pedidos, anúncios, reclamações, finanças) preservados.

---

## §8 Mapa de Refatoração

Arquivos existentes que precisam ser alinhados ao contrato:

| Arquivo                                     | Desvio                                                    | Ação necessária                               |
|---------------------------------------------|-----------------------------------------------------------|-----------------------------------------------|
| `lib/constants/integrations.ts`             | `IntegrationPlatform` tem 4 provedores (falta yampi, mercadolivre) | Importar `ProviderId` de `lib/integrations/types.ts` ou adicionar yampi/mercadolivre |
| `lib/types/database.ts`                     | `IntegrationPlatform` tem 4 provedores                    | Alinhar com `ProviderId` do catálogo           |
| `app/actions/integrations.ts`               | Switch cases sem yampi/mercadolivre                       | Adicionar cases ou usar registry dispatch      |
| `app/api/cron/sync-metrics/route.ts`        | Status checks usam `status: 'active'` (string livre)     | Migrar para `IntegrationStatus` do enum        |
| `app/(student)/integracoes/IntegrationsClient.tsx` | Plataformas definidas localmente, sem derivar do catálogo | Considerar consumir registry via props/API     |
| `workspace_integrations` table              | `status text` sem CHECK constraint                        | Migração futura para enum constraint           |

---

## §9 Rotas por Provedor

### meta_ads
- `POST app/api/integrations/meta/connect` — inicia OAuth
- `GET  app/api/integrations/meta/callback` — callback OAuth
- `GET  app/api/integrations/meta/accounts` — lista ad accounts
- `POST app/api/integrations/meta/sync` — sync métricas
- `POST app/api/integrations/disconnect` — desconectar

### google_ads
- `POST app/api/integrations/google-ads/connect` — inicia OAuth
- `GET  app/api/integrations/google-ads/callback` — callback OAuth
- `GET  app/api/integrations/google-ads/accounts` — lista customers
- `POST app/api/integrations/google-ads/sync` — sync métricas
- `POST app/api/integrations/disconnect` — desconectar

### ga4
- `GET  app/api/integrations/ga4/properties` — lista properties
- `POST app/api/integrations/ga4/select-property` — seleciona property
- `POST app/api/integrations/ga4/sync` — sync métricas
- `POST app/api/integrations/disconnect` — desconectar

### shopify
- `POST app/api/integrations/shopify/connect` — conectar via token
- `POST app/api/integrations/shopify/sync` — sync pedidos
- `POST app/api/integrations/disconnect` — desconectar

### yampi
- `POST app/api/integrations/yampi/connect` — conectar via one-click
- `POST app/api/integrations/yampi/sync` — sync pedidos
- `POST app/api/integrations/yampi/aggregate` — agregar métricas
- `GET  app/api/integrations/yampi/diagnose` — diagnóstico
- `POST app/api/integrations/yampi/webhook` — webhook ingest
- `POST app/api/integrations/disconnect` — desconectar

### mercadolivre
- `GET  app/api/integrations/mercadolivre/auth` — inicia OAuth
- `GET  app/api/integrations/mercadolivre/callback` — callback OAuth
- `POST app/api/integrations/mercadolivre/sync` — sync pedidos
- `POST app/api/integrations/mercadolivre/items-sync` — sync anúncios
- `POST app/api/integrations/mercadolivre/inventory-sync` — sync inventário
- `POST app/api/integrations/mercadolivre/finance-sync` — sync financeiro
- `POST app/api/integrations/mercadolivre/claims-sync` — sync reclamações
- `POST app/api/integrations/mercadolivre/backfill-fees` — backfill taxas
- `POST app/api/integrations/mercadolivre/backfill-status` — backfill status
- `POST app/api/integrations/mercadolivre/webhook` — webhook ingest
- `POST app/api/integrations/disconnect` — desconectar

---

## §10 Validação

A função `__VALIDATE_INTEGRATION_BLOCK__()` em `lib/integrations/validate.ts` valida:

1. Todos os 6 provedores presentes no catálogo
2. Zero provedores inventados
3. Todas as 4 capacidades obrigatórias para cada provedor
4. Todas as 10 capacidades opcionais no schema
5. 10 estados no enum de health com metadata
6. Transições definidas para cada estado
7. 9 fases no lifecycle com metadata
8. Cleanup policy para cada provedor
9. Matriz completa sem lacunas
10. Data tables declaradas para cada provedor
11. Routes declaradas para cada provedor

**Critério de convergência**: o bloco só fecha quando as 5 perguntas têm resposta única:

1. **Quais provedores?** — meta_ads, google_ads, ga4, shopify, yampi, mercadolivre
2. **O que toda integração sabe fazer?** — connect, disconnect, status_read, sync
3. **Capacidades extras por provedor?** — ver §4 Matriz
4. **Estados oficiais?** — ver §5 Status Model (10 estados)
5. **Lifecycle oficial?** — ver §6 (9 fases: connect → reconnect)
