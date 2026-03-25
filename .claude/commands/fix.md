# /fix — Diagnosticar e corrigir erros

> **Protocolo: Intake → Armed → Proof → Exec** (`.claude/AGENT-PROTOCOL.md`)
> INTAKE: absorver erro → extrair famílias → congelar contexto → b=1
> ARMED: resolver f(x)=1+x/10 → heartbeat=10/9 → desbloquear execução
> Verbo: PROCESSO + DECIDO. Ωobj = identificar e corrigir erro
> Ωin = mensagem de erro + stack trace. Ωout = código corrigido
> Ωcrit = typecheck + lint + test passando
> Loop: máx 3 níveis. Output DEVE conter TaskResult + Proof₁₀/₉.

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