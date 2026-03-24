# Skill: Auth & Security

## Auth Flow

1. **Middleware** (`proxy.ts`) — roda em TODA request
   - Refresh session via `getUser()` (não `getSession()` — seguro contra JWT spoofing)
   - Protected routes → redirect `/login?next=...`
   - Auth routes → redirect `/dashboard` se já autenticado
   - Rate limiting por IP

2. **API Auth** (`lib/api-auth.ts`)
   - `verifyWorkspaceAccess(request)` — retorna `{ workspace, user }` ou throws
   - Verifica membership em `workspace_members`
   - Super-admin bypass automático

## RBAC

### Profile Roles (globais)
- `student` — usuário padrão
- `admin` — admin do sistema
- `cx` — customer experience
- `financial` — financeiro
- `mentor` — mentor

### Workspace Roles (por workspace)
- `owner` — dono, permissão total
- `manager` — gerente
- `collaborator` — colaborador
- `mentee` — mentorado

### Permission Resolution
```typescript
resolvePermissions(role, customOverrides)
// deep-merge: default role permissions + custom overrides de workspace_members.permissions
```

## Super-Admin
- Email definido via `SUPER_ADMIN_EMAIL` (env, nunca hardcoded)
- Bypass ALL workspace checks
- Acessa qualquer workspace
- Observer mode para read-only

## Rate Limiting
- In-memory (`lib/rate-limit.ts`) + optional Upstash Redis
- 3 tiers por tipo de rota:
  - API: 60 req/min
  - Auth: 10 req/min
  - General: 120 req/min

## Security Headers (next.config.ts)
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

## Observer Mode
- Root owner observa qualquer workspace em read-only
- Session em `observer_sessions` + cookie
- Middleware bloqueia writes (POST/PUT/DELETE/PATCH)
- Audit log em `observer_audit_log`
- Lib: `lib/observer/` (8 módulos)
