# /preflight — Checagem completa antes de deploy

> **CATₓ ATIVO** — Ler `.claude/AGENT-PROTOCOL.md` antes de executar.
> Heartbeat: 10/9. Verbo: VERIFICO + AVALIO. Preflight = convergência check total.
> Ωobj = verificar se o projeto está pronto para deploy
> Ωcrit = todos 7 checks ✓ → CONVERGIDO (ready). Qualquer ✗ → DIVERGIDO (blocked).
> Cada check = sub-intent com seu próprio Ωobj/Ωcrit.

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
