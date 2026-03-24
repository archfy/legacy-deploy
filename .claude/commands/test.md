# /test — Rodar suite de testes

> **CATₓ ATIVO** — Ler `.claude/AGENT-PROTOCOL.md` antes de executar.
> Heartbeat: 10/9. Verbo: VERIFICO. Testes = verificação de convergência.
> Ωobj = validar que o sistema converge (todos testes passam)
> Ωcrit = 0 failures, 0 errors
> Cada teste falhando = gap detectado → repair CATₓ com stack trace como Ωin.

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
