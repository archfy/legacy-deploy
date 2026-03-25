# /test — Rodar suite de testes

> **Protocolo: Intake → Armed → Proof → Exec** (`.claude/AGENT-PROTOCOL.md`)
> INTAKE: absorver tarefa "test" → extrair famílias → congelar Ω → b=1
> ARMED: resolver f(x)=1+x/10 → heartbeat=10/9 → desbloquear execução
> Verbo: VERIFICO. Ωobj = validar que o sistema converge (todos testes passam)
> Ωcrit = 0 failures, 0 errors
> Cada falha = gap → repair. Output DEVE conter TaskResult + Proof₁₀/₉.

Executar testes com output detalhado e report de cobertura.

## Modos

### Todos os testes
```bash
npm test -- --reporter=verbose
```

### Por domínio (quando especificado)
```bash
# Unit tests de um domínio
npm test -- --reporter=verbose __tests__/lib/{domínio}*.test.ts

# Integration tests de um domínio
npm test -- --reporter=verbose __tests__/integration/{domínio}*.test.ts

# Component tests
npm test -- --reporter=verbose __tests__/components/{componente}*.test.tsx
```

### Watch mode
```bash
npm run test:watch
```

## Report

Após rodar, apresentar:
- Total de testes: passed / failed / skipped
- Tempo total de execução
- Se houver falhas: nome do teste + mensagem de erro + arquivo:linha
- Sugestão de fix para cada falha