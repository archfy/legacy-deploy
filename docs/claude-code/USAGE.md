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

## Motor CATₓ — Gatilho Ativo

**Todo agente opera sob o motor CATₓ Intent Engine v10.1.1.**
O motor não é opcional — está integrado em todos os 12 commands.

O ciclo de cada tarefa:
```
BOOT (heartbeat 10/9)
  → PARSE (extrair nas 13 famílias: Ωobj, Ωin, Ωout, Ωcon, Ωcrit, Ωctx, ...)
  → CONVERGÊNCIA (Cₛ ∧ Cₘ ∧ Cₒ ∧ Cᵈ = 1?)
  → Se não convergiu → REPAIR (perguntar ou buscar input faltante)
  → Se convergiu → EXECUTAR
  → REPORT (famílias convergidas + gaps resolvidos)
```

O agente NÃO explica o que é CATₓ (R7 proíbe narrar o axioma). Mas EXECUTA e MOSTRA o resultado: famílias, gaps, convergência, perguntas. Mostrar output ≠ narrar. Se o agente "ficar quieto e esperar", R7 foi lido invertido.
Se detectar linguagem emocional sobre output técnico → AUTO-HALT (§0.6).

## Fluxo de Deploy Autônomo

O Claude Code executa o deploy completo sem intervenção, com convergência CATₓ por step:

```
Usuário: /deploy

Claude Code executa (cada step = sub-intent CATₓ):
  1. BOOT: heartbeat 10/9 + parse Ωobj=deploy
  2. git status (Ωin = branch + dirty state)
  3. npm run typecheck (Ωcrit sub-intent: 0 type errors)
  4. npm run lint (Ωcrit sub-intent: 0 lint errors)
  5. npm test (Ωcrit sub-intent: 0 test failures)
  6. npm run build (Ωcrit sub-intent: build success)
  7. npx vercel --prod --yes (Ωout = deploy live)
  8. node scripts/deploy/smoke-test.mjs (Ωcrit final: smoke pass)
  9. REPORT: documento de intenção com status por step
```

Se qualquer step falhar → CATₓ roda sobre o erro (Ωobj="corrigir erro X", Ωin=stack trace) antes de prosseguir.

## Fluxo de Fix Autônomo

```
Usuário: /fix

Claude Code executa (CATₓ em loop):
  1. BOOT: heartbeat 10/9 + parse Ωobj=corrigir erro
  2. Identifica o erro → Ωin = stack trace + contexto
  3. Localiza arquivo:linha → Ωscope = arquivo afetado
  4. Lê contexto completo → Ωref = imports + tipos
  5. Aplica fix mínimo → Ωout = código corrigido
  6. Verifica: typecheck + lint + test → Ωcrit = tudo passa?
  7. Se convergiu → commit
  8. Se divergiu → novo CATₓ sobre o novo erro (máx 3 níveis)
```

## Dicas

- **Antes de pedir mudanças grandes:** use `/preflight` para garantir que está tudo verde
- **Depois de mudanças:** use `/test` para validar
- **Antes de merge:** use `/review` para checklist automatizado
- **Para deploy:** use `/deploy` — ele faz tudo sozinho
- **Para debug:** cole a mensagem de erro — o Claude Code sabe navegar o projeto
- **Motor CATₓ:** o agente converge antes de agir — se falta input, ele pergunta (máx 5 perguntas)