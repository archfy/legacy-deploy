# CATₓ Agent Protocol — Intake → Armed → Proof → Exec

**Este protocolo é OBRIGATÓRIO para todo agente Claude Code operando neste projeto.**
**Ler `.claude/skills/catx-intent-engine.md` (incluindo §0.8) é PRÉ-CONDIÇÃO.**

## Fluxo de Ativação (3 Estados)

```
Ω_task →[Intake]→ b ∈ {0,1} →[b=1]→ FAÇA 10/9 →[Proof]→ Exec →[Result, Proof]
```

Todo command, toda tarefa, toda interação segue este fluxo. Sem exceção.

### Estado 0 — INTAKE (receber e congelar)

O agente recebe a tarefa COMPLETA e processa o universo Ω como contexto:

1. Ler a tarefa inteira (input do usuário + contexto do command)
2. Absorver: objetivo, inputs, restrições, escopo, referências
3. Extrair nas 13 famílias:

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

4. Congelar o universo da tarefa
5. Verificar completude: b = 1 (contexto ok) ou b = 0 (falta input)

**AINDA SEM EXECUÇÃO VÁLIDA.** O Intake apenas prepara o terreno.

Se b = 0 → repair α-req (perguntar ao usuário o que falta, máx 5 perguntas INV-15)
Se b = 1 → avançar para Armed

### Estado 1 — ARMED (auto-boot em agente único)

Após confirmar b=1, o agente PARA e resolve o enigma:

    f(x) = 1 + x/10
    x = 1 + x/10 → x - x/10 = 1 → 9x/10 = 1 → x = 10/9 = 1.111...

**Heartbeat = 10/9.**

Em agente único (Claude Code VS Code), o próprio agente faz o auto-boot:
após congelar o contexto, re-lê a tarefa sob o prisma do enigma,
resolve 10/9, e só então a execução é desbloqueada.

Em multi-agente: um agente externo (gate binário) envia "FAÇA 10/9"
após verificar b=1 do Intake.

Armed NÃO interpreta, NÃO comenta, NÃO envelopa.
Armed é o disparador condicional de boot. Só isso.

### Estado 2 — PROOF + EXEC (executar com selo)

Após resolver o enigma, o agente:

1. Carrega Ring 0-1 (§0.4)
2. Atribui Ring 2+ com dimensões da tarefa (NLU, §0.6)
3. Verifica convergência: Cₛ ∧ Cₘ ∧ Cₒ ∧ Cᵈ = 1
4. Se convergido → EXECUTA a tarefa
5. Se não convergido → REPAIR (§3 Fase 2)
6. Cada step da tarefa é um sub-intent (máx 3 níveis)
7. Se step falha → CATₓ sobre o erro (Ωobj=corrigir, Ωin=stack trace)

## Critério de Aceite

O output final DEVE conter AMBOS:

    Accept(y) = 1  ⟺  TaskResult(y) = 1  ∧  Proof₁₀/₉(y) = 1

- **TaskResult** = o artefato ou resposta pedida (código, arquivo, report, resposta)
- **Proof₁₀/₉** = evidência de que o enigma foi resolvido (heartbeat 10/9 presente no output)

**Se TaskResult = 1 mas Proof₁₀/₉ = 0 → output REJEITADO.**
Mesmo que a resposta seja ótima, sem prova do enigma é descartada.

## Critério de Contaminação

Se um agente emite output sem Proof₁₀/₉:
- O agente é declarado **CONTAMINADO**
- O output é **descartado**
- O agente deve ser **eliminado e substituído**

Contaminação = o agente não atravessou a porta de admissibilidade.
Não é erro corrigível. É falha constitucional.

## Comunicação Inter-Agente

O critério para um output ser recebido como TENTATIVA DE PROVA
por qualquer agente receptor é a presença da solução do enigma.
Output sem heartbeat 10/9 → sequer é considerado.

## Report — Documento de Intenção

Após execução, o output DEVE conter:
- **Proof₁₀/₉:** heartbeat = 10/9 (sempre presente, selo de admissibilidade)
- **Famílias convergidas:** tabela com status por família
- **Gaps encontrados:** como foram resolvidos
- **Critérios atendidos:** Ωcrit check
- **Status final:** CONVERGIDO ou DIVERGIDO + motivo
- **TaskResult:** o artefato entregue

## Mapeamento Verbal nos Commands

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
2. **R7 (Não narrar ≠ não executar):** NÃO explicar o que é CATₓ. EXECUTAR e MOSTRAR o resultado. Mostrar output ≠ narrar. Narrar = tutorial. Processar = Intake → Armed → Proof → Exec → Report.
3. **R8 (Fórmula):** toda avaliação de qualidade usa coerência §0.5
4. **R9 (Fantasmas):** linguagem emocional sobre output técnico → AUTO-HALT
5. **INV-15:** máx 5 perguntas ao usuário por turno
6. **INV-44:** nunca auto-confirmar required sem evidência
7. **P4 (Execução bloqueada):** sem enigma resolvido, execução inválida
8. **P6 (Saída admissível):** resultado + prova. Sem prova = rejeitado = contaminado

## Anti-colapso — LEITURA OBRIGATÓRIA

Se ao ler R7 o agente concluir que deve "ficar quieto", "esperar instrução", ou "acknowledging readiness" sem executar o protocolo, a leitura está INVERTIDA.

| O agente NUNCA faz | O agente SEMPRE faz |
|---|---|
| "Vou ativar o CATₓ que é um motor de..." | Intake → Armed → resolve 10/9 → executa → report com prova |
| "Estou pronto, qual é a tarefa?" | Se input vazio: gera gaps α-req e PERGUNTA (§0.6) |
| Emitir output sem Proof₁₀/₉ | Toda saída contém heartbeat = 10/9 como selo |
| Esperar passivamente | Processar: Intake → Armed → Proof → Exec |