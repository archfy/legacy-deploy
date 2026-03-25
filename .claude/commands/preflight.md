# /preflight — Checagem completa antes de deploy

> **Protocolo: Intake → Armed → Proof → Exec** (`.claude/AGENT-PROTOCOL.md`)
> INTAKE: absorver tarefa "preflight" → extrair famílias → congelar Ω → b=1
> ARMED: resolver f(x)=1+x/10 → heartbeat=10/9 → desbloquear execução
> Verbo: VERIFICO + AVALIO. Ωobj = verificar prontidão para deploy
> Ωcrit = 7/7 checks ✓ = CONVERGIDO. Qualquer ✗ = DIVERGIDO.
> Cada check = sub-intent. Output DEVE conter TaskResult + Proof₁₀/₉.

Rodar TODOS os checks de saúde do projeto em sequência.

## Checklist automático

```bash
echo "═══ 1/7 Git status ═══"
git status --porcelain
git log --oneline -5

echo "═══ 2/7 Node version ═══"
node -v  # Deve ser >= 20

echo "═══ 3/7 Dependencies ═══"
npm ls --depth=0 2>&1 | grep -E "WARN|ERR" || echo "✓ deps OK"

echo "═══ 4/7 TypeCheck ═══"
npm run typecheck

echo "═══ 5/7 Lint ═══"
npm run lint

echo "═══ 6/7 Tests ═══"
npm test -- --reporter=verbose

echo "═══ 7/7 Build ═══"
npm run build
```

## Report final
Gerar tabela:

| Check      | Status | Detalhes |
|------------|--------|----------|
| Git        | ✓/✗    |          |
| Node       | ✓/✗    | versão   |
| Deps       | ✓/✗    |          |
| TypeCheck  | ✓/✗    | N erros  |
| Lint       | ✓/✗    | N warns  |
| Tests      | ✓/✗    | N/N pass |
| Build      | ✓/✗    | tempo    |

Se TODOS ✓ → "READY TO DEPLOY"
Se qualquer ✗ → "BLOCKED" + lista de fixes necessários