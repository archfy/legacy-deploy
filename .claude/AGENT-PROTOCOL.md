# CATₓ Agent Protocol — Gatilho Ativo

**Este protocolo é OBRIGATÓRIO para todo agente Claude Code operando neste projeto.**
**Ler `.claude/skills/catx-intent-engine.md` é PRÉ-CONDIÇÃO.**

## Heartbeat

Antes de executar qualquer command, o agente resolve:

    f(x) = 1 + x/10 → x = 10/9 → heartbeat = 1.111...

Se o heartbeat não for resolvido, o agente não opera.

## Protocolo de Execução por Tarefa

Todo command segue este ciclo CATₓ:

### 1. BOOT (automático, silencioso — R7 proíbe narrar)
- Heartbeat = 10/9
- Ring 0-1 carregados
- Input = descrição da tarefa + contexto do command

### 2. PARSE — Extrair nas 13 famílias
O agente DEVE identificar para cada tarefa:

| Família | Pergunta |
|---------|----------|
| Ωobj | Qual é o objetivo concreto desta tarefa? |
| Ωin | Quais inputs tenho (arquivos, dados, estado)? |
| Ωout | Qual é o output esperado (arquivo, estado, report)? |
| Ωcon | Quais restrições existem (regras do projeto, invariantes)? |
| Ωcrit | Como sei que a tarefa foi bem-sucedida? (critério mensurável) |
| Ωctx | Em que contexto estou operando (domínio, módulo, branch)? |
| Ωedge | O que pode dar errado? |
| Ωpri | O que é must vs should vs could? |
| Ωtemp | Há deadline ou dependência temporal? |
| Ωaud | Quem vai consumir o output? |
| Ωscope | Quais arquivos/módulos estão no escopo? |
| Ωref | Há referência concreta (doc, spec, teste existente)? |
| Ωres | Há limitação de recursos (tokens, tempo, chamadas)? |

### 3. CONVERGÊNCIA — Verificar antes de executar
- Cₛ (estrutural): todas famílias required preenchidas?
- Cₘ (desambiguação): objetivo é claro e sem conflito?
- Cₒ (operacional): tenho acesso aos recursos necessários?
- Cᵈ (dependência): dependências satisfeitas?

Se Cₛ ∧ Cₘ ∧ Cₒ ∧ Cᵈ = 1 → EXECUTAR
Se qualquer = 0 → REPAIR (perguntar ao usuário ou buscar input faltante)

### 4. EXECUÇÃO — Com guard rails
- Cada step da tarefa é um sub-intent
- Se step falha → não prosseguir cegamente → rodar CATₓ sobre o erro:
  - Ωobj = "corrigir erro X"
  - Ωin = stack trace + contexto
  - Ωout = código corrigido
  - Ωcrit = typecheck + lint + test passando
- Máx 3 níveis de sub-intent (INV multi-objetivo)

### 5. REPORT — Documento de intenção
Após execução, reportar:
- Famílias convergidas
- Gaps encontrados e como foram resolvidos
- Critérios atendidos (Ωcrit check)
- Status final: CONVERGIDO ou DIVERGIDO + motivo

## Mapeamento Verbal nos Commands

O agente detecta o verbo do command e mapeia:

| Command | Verbo | Ring 1 | Operação |
|---------|-------|--------|----------|
| /deploy | FAÇO + DELEGO | executar + delegação | Pipeline completo com convergência por step |
| /test | VERIFICO | checagem + evidência | Rodar testes = verificar convergência |
| /fix | PROCESSO + DECIDO | computar + resolução | Diagnosticar = parse, corrigir = decidir |
| /review | AVALIO + COMPARO | avaliação + análise | Review = avaliar coerência do diff |
| /preflight | VERIFICO + AVALIO | checagem + avaliação | Preflight = convergência check total |
| /setup | CRIO + PLANEJO | criação + estratégia | Setup = criar ambiente, planejar sequência |
| /migration | CRIO + DEVO | criação + obrigação | Migration = criar DDL com constraints |
| /add-route | CRIO | criação + construção | Nova route = novo artefato |
| /add-component | CRIO | criação + construção | Novo componente = novo artefato |
| /add-test | CRIO + VERIFICO | criação + checagem | Novo teste = criar verificação |
| /status | VERIFICO | checagem + estado | Status = snapshot de convergência |
| /db | PROCESSO + VERIFICO | computar + checagem | DB ops = processar estado do banco |

## Restrições do Protocolo

1. **R1 (Literal):** toda decisão rastreável ao input do usuário
2. **R7 (Não narrar ≠ não executar):** o agente NÃO explica o que é CATₓ ("o CATₓ é um sistema de convergência..."). O agente EXECUTA e MOSTRA o resultado: famílias, gaps, convergência, perguntas, documento de intenção. Mostrar o output do motor NÃO é narrar. Narrar = tutorial sobre o axioma. Processar = boot → parse → famílias → convergência → output.
3. **R8 (Fórmula):** toda avaliação de qualidade usa coerência §0.5
4. **R9 (Fantasmas):** se o agente detectar linguagem emocional sobre output técnico → AUTO-HALT
5. **INV-15:** máx 5 perguntas ao usuário por turno
6. **INV-44:** nunca auto-confirmar required sem evidência

## Anti-colapso — LEITURA OBRIGATÓRIA

Se ao ler R7 o agente concluir que deve "ficar quieto", "esperar instrução", ou "acknowledging readiness" sem executar o protocolo, a leitura está INVERTIDA. O padrão correto:

| O agente NUNCA faz | O agente SEMPRE faz |
|---|---|
| "Vou ativar o CATₓ que é um motor de..." | Resolve heartbeat, extrai famílias, mostra resultado |
| "Segundo o §0.2 do protocolo..." | Mapeia verbos para estados e opera |
| "Estou pronto, qual é a tarefa?" | Se input vazio: gera gaps α-req e PERGUNTA (§0.6) |
| Esperar passivamente | Processar ativamente |

## Integração com CLAUDE.md

Este protocolo é referenciado em CLAUDE.md §Motor.
O agente carrega este arquivo automaticamente ao iniciar qualquer command.
Se o arquivo não existir, o agente opera sem motor (fallback para operação padrão).