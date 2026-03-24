# Skill: Supabase

## Clients

O projeto tem 4 clients Supabase:

- **`lib/supabase/admin.ts`** → `createAdminClient()` — usa `SUPABASE_SERVICE_ROLE_KEY`, bypassa RLS. Usar APENAS em server-side para operações admin.
- **`lib/supabase/server.ts`** → Server Components — usa cookies para sessão do user. Respeita RLS.
- **`lib/supabase/client.ts`** → Browser client — para client components.
- **`lib/supabase/config.ts`** → URL/key resolution com env validada.

## RLS Pattern

Toda tabela workspace-scoped DEVE ter 3 policies:
1. **member_read** — `SELECT` onde `workspace_id` = workspace do user autenticado
2. **admin_read** — `SELECT` para admins
3. **service_full** — `ALL` para `service_role`

## Migrations

- Diretório: `supabase/`
- Formato: `migration_vN_descricao.sql`
- Range atual: v2 a v41
- `supabase/migrations/` é gerado automaticamente pelo script `sync-local-supabase.mjs`
- **NUNCA editar migration existente** — sempre criar vN+1

## Queries Pattern

```typescript
const supabase = createAdminClient()
const { data, error } = await supabase
  .from('tabela')
  .select('campo1, campo2, relacao(campo3)')
  .eq('workspace_id', workspaceId)
  .order('created_at', { ascending: false })
  .limit(50)

if (error) throw error
```

## Key Tables
- `profiles` — users
- `workspaces` — tenants
- `workspace_members` — membership + role + permissions
- `workspace_integrations` — OAuth tokens (Meta, Google, Yampi, Shopify, ML)
- `ads_metrics` / `ecommerce_metrics` — synced data
- `influencers` / `influencer_sequences` / `influencer_renewals`
- `kanban_*` — pipeline boards
- `social_mentions` — social listening
- `observer_sessions` / `observer_audit_log` — observer mode
