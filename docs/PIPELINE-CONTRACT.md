# PIPELINE-CONTRACT.md — Constituição do Bloco Pipeline / Kanban / Ads Monitorados

> **Versão:** 1.0 · **Onda:** 4 · **Data:** 2026-03-21

---

## 1. Propósito

O bloco Pipeline é a camada **operacional/visual** que conecta creators, mentions, posts e ads em um fluxo kanban navegável. Ads Monitorados é a subcamada que vincula entidades a contexto de anúncios.

---

## 2. Fronteiras formais

| Aspecto | Pipeline/Ads (Onda 4) | Bloco 1 (Integrações) | Tasks (existente) |
|---|---|---|---|
| **Natureza** | Workflow operacional de conteúdo/creators/ads | Coleta e sync de dados | Tarefas genéricas |
| **Foco** | Visualizar, priorizar, mover, vincular | Conectar APIs, importar dados | Checklists operacionais |
| **Regra** | NÃO é kanban genérico | NÃO duplicado aqui | NÃO duplicado aqui |

---

## 3. Catálogo de subdomínios

### 3.1 Pipeline Board — Board kanban por workspace e scope
### 3.2 Pipeline Cards — Cards tipados vinculados a entidades
### 3.3 Stages / Workflow — 8 estágios com transições auditáveis
### 3.4 Card Detail — Agregação de identidade, timeline, ad flags
### 3.5 Linking — Vínculo cross-block (creator↔mention↔post↔ad↔card)
### 3.6 Ad Usage Flags — Marcação de entidades usadas em anúncios
### 3.7 Ads Monitorados — Visualização operacional dos ad flags

---

## 4. Capacidades obrigatórias

| Capacidade | Implementação |
|---|---|
| Criar/listar boards por scope | `lib/pipeline/board.ts` |
| CRUD de cards | `lib/pipeline/cards.ts` |
| Mover card entre estágios | `lib/pipeline/workflow.ts` |
| Card detail com timeline + ad flags | `lib/pipeline/card-detail.ts` |
| Linking cross-block | `lib/pipeline/linking.ts` |
| Link/unlink entity ↔ ad usage | `lib/ads-usage/flags.ts` |
| Observabilidade | `lib/pipeline/observability.ts` + `lib/ads-usage/observability.ts` |

---

## 5. Stages

| Stage | Label | Descrição |
|---|---|---|
| inbox | Inbox | Novos items aguardando triagem |
| triage | Triagem | Em análise inicial |
| shortlisted | Shortlist | Selecionados para contato |
| contacted | Contatado | Contato realizado |
| negotiating | Negociando | Em negociação ativa |
| approved | Aprovado | Aprovado para ação |
| active | Ativo | Em execução |
| archived | Arquivado | Finalizado ou descartado |

**Regras de transição:** Qualquer stage pode avançar ou retroceder, exceto: `archived` é terminal (sem saída). Self-move é no-op.

---

## 6. Card types

| Type | Icon | Descrição |
|---|---|---|
| creator | 👤 | Perfil de creator |
| mention | 💬 | Menção social |
| post | 📸 | Post de conteúdo |
| ad | 📢 | Anúncio monitorado |
| campaign | 🎯 | Campanha de creators |
| alert | ⚠️ | Alerta social |

---

## 7. Lifecycle do card

```
Entidade detectada (Social/Creators/Ads)
  → Card criado em inbox (event: created)
  → Triagem manual ou automatizada (event: moved inbox→triage)
  → Progressão: shortlisted → contacted → negotiating → approved → active
  → Ou arquivamento direto (event: moved *→archived)
  → Cada transição gera pipeline_card_event com from/to/actor
```

---

## 8. Mapa das tabelas

| Tabela | Descrição | FK |
|---|---|---|
| `pipeline_boards` | Board por workspace+scope | `workspace_id` |
| `pipeline_cards` | Cards tipados | `board_id`, `workspace_id` |
| `pipeline_card_events` | Audit trail | `card_id`, `workspace_id` |
| `ad_usage_flags` | Vínculo entity↔ad | `workspace_id` |

---

## 9. Mapa das rotas API

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/pipeline` | Listar boards |
| POST | `/api/pipeline` | Criar/get board |
| GET | `/api/pipeline/cards` | Listar cards por board |
| POST | `/api/pipeline/cards` | Criar card |
| GET | `/api/pipeline/cards/[id]` | Card detail |
| POST | `/api/pipeline/cards/[id]/move` | Mover card |
| GET | `/api/ads-monitorados` | Listar ad flags |
| GET | `/api/ads-monitorados/[id]` | Detalhe ad flag |
| POST | `/api/ads-monitorados/link` | Vincular entity↔ad |
| DELETE | `/api/ads-monitorados/link` | Desvincular |

---

## 10. Mapa das páginas UI

| Rota | Descrição |
|---|---|
| `/pipeline` | Board kanban com colunas e cards |
| `/ads-monitorados` | Listagem de ads monitorados com filtros |

---

## 11. Componentes UI

| Componente | Descrição |
|---|---|
| `PipelineBoard` | Board completo com todas as colunas |
| `PipelineColumn` | Coluna individual de stage |
| `PipelineCard` | Card visual com tipo, prioridade, score |
| `CardDetailDrawer` | Drawer com detail + timeline + ad flags + move |
| `AdMonitorCard` | Card de ad monitorado |
| `AdMonitorFilters` | Filtros por plataforma e entity type |
| `AdMonitorDetail` | Drawer de detalhe de ad flag |

---

## 12. Relação com Social Listening (Onda 1+2)

Pipeline **consome** mentions e alerts como cards (entity_type=mention, entity_type=alert). Social Listening **não depende** do Pipeline.

---

## 13. Relação com Creators (Onda 3)

Pipeline **consome** creators como cards (entity_type=creator). Health score e media kit podem enriquecer o card detail. Creators **não depende** do Pipeline.

---

## 14. Relação com Ads (Bloco 1)

Ad Usage Flags **lê** contexto de ads já coletados pelo Bloco 1. **NÃO recolhe** anúncios do zero. É camada operacional/visual sobre dados existentes.

---

## 15. Observabilidade — eventos

| Evento | Serviço |
|---|---|
| `pl:pipeline_board_loaded` | pipeline |
| `pl:pipeline_card_created` | pipeline |
| `pl:pipeline_card_moved` | pipeline |
| `pl:pipeline_card_detail_opened` | pipeline |
| `ad:ad_usage_linked` | ads-usage |
| `ad:ad_usage_unlinked` | ads-usage |
| `ad:ads_monitor_loaded` | ads-usage |

---

## 16. Anti-redundância

- NÃO contém auth/middleware/multi-org/shell do doador
- NÃO duplica engine de ads do Bloco 1
- NÃO é kanban genérico do sistema
- Usa `verifyWorkspaceAccess` + `checkPermission('creator_intelligence')`
