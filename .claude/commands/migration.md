# /migration — Criar nova migration SQL

> **CATₓ ATIVO** — Ler `.claude/AGENT-PROTOCOL.md` antes de executar.
> Heartbeat: 10/9. Verbo: CRIO + DEVO. Migration = criar DDL com constraints obrigatórias.
> Ωobj = nova migration SQL válida e segura
> Ωcon = NUNCA editar migrations existentes (v2-v41) + IF NOT EXISTS + RLS obrigatório
> Ωcrit = migration aplica sem erro + backward compatible + RLS policies criadas
> Ωref = última migration existente (determinar vN+1)

## Regras
1. NUNCA editar migrations existentes (v2 a v41)
2. Nova migration = novo arquivo `supabase/migration_vN_descricao.sql`
3. Determinar N = último número + 1 (verificar `ls supabase/migration_v*.sql | sort -V | tail -1`)
4. Seguir padrão existente (DDL → RLS → indexes → seed se necessário)

## Template
```sql
-- migration_vN_descricao.sql
-- Descrição: [o que esta migration faz]
-- Data: [data atual]
-- Autor: Claude Code

BEGIN;

-- DDL
-- [CREATE TABLE / ALTER TABLE / etc.]

-- RLS Policies
-- [CREATE POLICY / etc.]

-- Indexes
-- [CREATE INDEX / etc.]

COMMIT;
```

## Checklist
- [ ] Usa `IF NOT EXISTS` para CREATE TABLE/INDEX
- [ ] Não quebra backward compatibility
- [ ] RLS policies criadas para workspace isolation
- [ ] Indexes para queries frequentes
- [ ] Testável via `supabase db reset` local

## Aplicar localmente
```bash
npm run local:supabase:sync
# Ou diretamente:
# supabase db reset --linked
```
