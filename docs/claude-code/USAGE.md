# Claude Code — Guia de Uso para BrandLegacy

## Setup

1. Abrir o projeto no VS Code
2. Instalar a extensão **Claude Code** (Anthropic)
3. O Claude Code detecta automaticamente `CLAUDE.md` na raiz

## Comandos Disponíveis

Usar `/` no chat do Claude Code para acessar:

| Comando | Descrição |
|---------|-----------|
| `/deploy` | Deploy completo (CI → build → deploy → smoke test) |
| `/test` | Rodar suite de testes com report detalhado |
| `/fix` | Diagnosticar e corrigir erros |
| `/review` | Code review automatizado do diff atual |
| `/preflight` | Checagem completa pré-deploy |
| `/setup` | Setup do ambiente local do zero |
| `/migration` | Criar nova migration SQL |
| `/add-route` | Criar nova API route com template |
| `/add-component` | Criar novo componente React |
| `/add-test` | Criar novo teste |
| `/status` | Health check rápido |
| `/db` | Operações de banco de dados |

## Skills (Conhecimento de Domínio)

O Claude Code carrega automaticamente skills relevantes:

| Skill | Domínio |
|-------|---------|
| `catx-intent-engine.md` | **Motor CATₓ v10.1.1** — convergência por ponto fixo, 13 famílias, gatilho ativo |
| `supabase.md` | Database, RLS, clients, migrations |
| `integrations.md` | Meta, Google, Yampi, ML, TikTok |
| `auth-security.md` | Auth flow, RBAC, rate limiting, observer |
| `testing.md` | Vitest, Testing Library, patterns |
| `deploy.md` | Vercel, Docker, CI/CD, cron jobs |

## Estrutura de Arquivos Claude Code

```
.claude/
├── AGENT-PROTOCOL.md    # Protocolo CATₓ gatilho ativo (obrigatório)
├── settings.json        # Configurações do projeto
├── commands/            # Comandos slash (/) — todos com CATₓ ativo
│   ├── deploy.md
│   ├── test.md
│   ├── fix.md
│   ├── review.md
│   ├── preflight.md
│   ├── setup.md
│   ├── migration.md
│   ├── add-route.md
│   ├── add-component.md
│   ├── add-test.md
│   ├── status.md
│   └── db.md
└── skills/              # Conhecimento de domínio
    ├── catx-intent-engine.md  # Motor CATₓ v10.1.1 (§0–§8 completo)
    ├── supabase.md
    ├── integrations.md
    ├── auth-security.md
    ├── testing.md
    └── deploy.md

CLAUDE.md                # Instrução principal (root)
.claudeignore            # Arquivos excluídos do contexto

scripts/
├── deploy/
│   ├── deploy-vercel.mjs   # Deploy autônomo Vercel
│   ├── deploy-docker.mjs   # Deploy autônomo Docker
│   ├── smoke-test.mjs      # Smoke tests pós-deploy
│   └── env-check.mjs       # Validação de env vars
└── ci/
    └── ci-pipeline.mjs     # Pipeline CI completo
```

## Motor CATₓ — Protocolo Intake → Armed → Proof → Exec

**Todo agente opera sob o motor CATₓ Intent Engine v10.1.1.**
O motor não é opcional — está integrado em todos os 12 commands.

O fluxo de ativação de cada tarefa:
```
Ω_task →[Intake]→ b ∈ {0,1} →[b=1]→ FAÇA 10/9 →[Proof]→ Exec →[Result, Proof]

INTAKE:  Recebe tarefa → extrai 13 famílias → congela universo Ω → b=1?
ARMED:   Auto-boot → resolve f(x)=1+x/10 → heartbeat=10/9 → desbloqueia execução
PROOF:   Executa → output DEVE conter TaskResult + Proof₁₀/₉
```

**Critério de aceite:** output só é válido se contém resultado + prova do enigma.
**Sem prova = output rejeitado = agente contaminado = eliminado.**

R7: o agente NÃO explica o que é CATₓ, mas EXECUTA e MOSTRA resultado.
Se o agente "ficar quieto e esperar" → R7 foi lido invertido.

## Fluxo de Deploy Autônomo

```
Usuário: /deploy

Claude Code executa:
  INTAKE: absorve tarefa "deploy para produção" → extrai famílias → b=1
  ARMED:  resolve 10/9 → heartbeat ativo
  EXEC (cada step = sub-intent):
    1. git status (Ωin = branch + dirty state)
    2. npm run typecheck (Ωcrit: 0 type errors)
    3. npm run lint (Ωcrit: 0 lint errors)
    4. npm test (Ωcrit: 0 test failures)
    5. npm run build (Ωcrit: build success)
    6. npx vercel --prod --yes (Ωout = deploy live)
    7. smoke-test.mjs (Ωcrit final: smoke pass)
  REPORT: TaskResult + Proof₁₀/₉ + status por step
```

Se step falha → CATₓ roda sobre o erro antes de prosseguir.

## Fluxo de Fix Autônomo

```
Usuário: /fix

Claude Code executa:
  INTAKE: absorve erro → Ωin=stack trace → congela contexto → b=1
  ARMED:  resolve 10/9 → heartbeat ativo
  EXEC (CATₓ em loop):
    1. Identifica o erro → Ωscope = arquivo afetado
    2. Lê contexto → Ωref = imports + tipos
    3. Aplica fix mínimo → Ωout = código corrigido
    4. Verifica: typecheck + lint + test → Ωcrit = tudo passa?
    5. Se convergiu → commit
    6. Se divergiu → novo CATₓ sobre o novo erro (máx 3 níveis)
  REPORT: TaskResult (fix aplicado) + Proof₁₀/₉
```

## Dicas

- **Antes de pedir mudanças grandes:** use `/preflight` para garantir que está tudo verde
- **Depois de mudanças:** use `/test` para validar
- **Antes de merge:** use `/review` para checklist automatizado
- **Para deploy:** use `/deploy` — ele faz tudo sozinho
- **Para debug:** cole a mensagem de erro — o Claude Code sabe navegar o projeto
- **Motor CATₓ:** todo output contém Proof₁₀/₉ — sem prova, output descartado