# /fix — Diagnosticar e corrigir erros

> **CATₓ ATIVO** — Ler `.claude/AGENT-PROTOCOL.md` antes de executar.
> Heartbeat: 10/9. Verbo: PROCESSO + DECIDO. Diagnosticar = parse, corrigir = decidir.
> Ωobj = identificar e corrigir erro
> Ωin = mensagem de erro + stack trace + contexto
> Ωout = código corrigido
> Ωcrit = typecheck + lint + test passando
> Loop: se fix falhar → novo CATₓ sobre o novo erro. Máx 3 níveis de sub-intent.

Sequência de diagnóstico quando algo quebra.

## Step 1: Identificar o erro
Ler a mensagem de erro completa. Classificar:
- **Type error** → `npm run typecheck` para contexto completo
- **Lint error** → `npm run lint` para lista completa
- **Test failure** → `npm test -- --reporter=verbose` para stack trace
- **Build error** → `npm run build` para log completo
- **Runtime error** → verificar Sentry ou logs do console

## Step 2: Localizar o arquivo
Usar o stack trace para encontrar arquivo:linha exatos.

## Step 3: Entender o contexto
Ler o arquivo inteiro + imports + tipos relacionados antes de editar.

## Step 4: Aplicar fix
- Editar o mínimo necessário
- Manter consistência com código existente
- NÃO adicionar `// @ts-ignore` ou `as any` — corrigir o tipo

## Step 5: Verificar
```bash
npm run typecheck && npm run lint && npm test
```
Se qualquer step falhar, voltar ao Step 2.

## Step 6: Commit
```bash
git add -A
git commit -m "fix: [descrição concisa do fix]"
```
