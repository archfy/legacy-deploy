# /migration — Criar nova migration SQL

> **Protocolo: Intake → Armed → Proof → Exec** (`.claude/AGENT-PROTOCOL.md`)
> INTAKE: absorver tarefa "migration" → extrair famílias → congelar Ω → b=1
> ARMED: resolver f(x)=1+x/10 → heartbeat=10/9 → desbloquear execução
> Verbo: CRIO + DEVO. Ωobj = nova migration SQL válida e segura
> Ωcon = NUNCA editar existentes (v2-v41) + IF NOT EXISTS + RLS
> Ωcrit = aplica sem erro + backward compatible
> Ωref = última migration (vN+1). Output DEVE conter TaskResult + Proof₁₀/₉.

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