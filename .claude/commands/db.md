# /db — Operações de banco de dados

> **Protocolo: Intake → Armed → Proof → Exec** (`.claude/AGENT-PROTOCOL.md`)
> INTAKE: absorver tarefa "db" → extrair famílias → congelar Ω → b=1
> ARMED: resolver f(x)=1+x/10 → heartbeat=10/9 → desbloquear execução
> Verbo: PROCESSO + VERIFICO. Ωobj = operação de banco solicitada
> Ωcon = NUNCA editar migration aplicada + RLS obrigatório
> Ωcrit = operação sem erro + dados consistentes
> Ωedge = DROP → CONFIRMAR antes. Output DEVE conter TaskResult + Proof₁₀/₉.

## Operações disponíveis

### Reset local
```bash
npm run local:supabase:sync
# ou
npx supabase db reset --linked
```

### Criar nova migration
Ver comando `/migration`

### Verificar estado
```bash
npx supabase status
npx supabase db diff --linked
```

### Seed data
```bash
npm run local:preview:seed
```

### Listar migrations
```bash
ls -la supabase/migration_v*.sql | awk '{print $NF}'
```

### Aplicar migrations em produção
⚠ CUIDADO — via Supabase Dashboard ou CLI:
```bash
npx supabase db push --linked
```

## Tabelas-chave

| Tabela | Domínio | Multi-tenant |
|--------|---------|-------------|
| profiles | Auth | Não (global) |
| workspaces | Core | Não (é o tenant) |
| workspace_members | Core | Sim |
| workspace_integrations | Integrations | Sim |
| ads_metrics | Ads | Sim |
| ecommerce_metrics | E-commerce | Sim |
| yampi_orders / yampi_metrics | Yampi | Sim |
| ml_orders / ml_inventory | ML | Sim |
| influencers | Influencers | Sim |
| influencer_sequences | Influencers | Sim |
| kanban_* | Pipeline | Sim |
| social_mentions | Social | Sim |
| observer_sessions | Observer | Global |

## RLS
- 53 policies ativas
- Padrão: 3 policies por tabela (member_read, admin_read, service_full)
- NUNCA bypassar RLS em client-side
- `createAdminClient()` (service_role) bypassa RLS — usar com cuidado