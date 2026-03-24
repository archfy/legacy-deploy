# Sovereign Observer Mode — Contract

## Overview

The Sovereign Observer Mode allows the root owner (`super@xp.com`) to observe any tenant workspace in **read-only mode** without becoming a member of the workspace.

### Key Properties

| Property | Guarantee |
|---------|-----------|
| **Identity** | Root owner remains global identity — never enters `workspace_members` |
| **Read-only** | All write operations (POST/PUT/PATCH/DELETE) return 403 |
| **Invisible** | Tenant cannot see the observer in any list, presence, or notification |
| **Audited** | Every route access and blocked mutation is logged in `observer_audit_log` |
| **Temporal** | Sessions expire after 4 hours or can be manually revoked |
| **Scoped** | All queries are scoped to `target_workspace_id` |

## Architecture

```
Root Owner (super@xp.com)
    │
    ├── POST /api/admin/observer/start
    │   └── Creates observer_session (DB)
    │   └── Sets observer_session_id cookie (httpOnly)
    │
    ├── Middleware intercepts ALL API requests
    │   ├── If observer_session_id cookie present:
    │   │   ├── GET requests → allowed (audit logged)
    │   │   ├── POST/PUT/PATCH/DELETE → 403 observer_read_only_mode (audit logged)
    │   │   └── Observer management routes → exempt
    │   └── If no cookie → normal flow
    │
    ├── GET /api/admin/observer/context?include_projection=true
    │   └── Returns workspace data via readOnlyTenantProjection
    │
    ├── POST /api/admin/observer/stop
    │   └── Revokes session + clears cookies
    │
    └── GET /api/admin/observer/audit
        └── Returns internal audit trail
```

## Session Lifecycle

### Create

```
POST /api/admin/observer/start
{
  "target_workspace_id": "uuid",
  "view_profile": "owner" | "manager" | "collaborator" | "mentee",
  "reason": "optional description"
}
```

- Verifies caller is root owner (`isSuperAdminEmail`)
- Revokes any existing active session for the same root+target pair
- Creates `observer_session` with `mode=read_only`
- Sets `observer_session_id` and `observer_target_workspace_id` cookies
- Returns session object

### Observe

While session is active:
- All GET requests pass through normally — observer sees workspace data
- All write requests are blocked with 403 `observer_read_only_mode`
- Every request generates an `observer_audit_log` entry
- Observer does NOT appear in `workspace_members` — invisible to tenant

### Revoke

```
POST /api/admin/observer/stop
{
  "target_workspace_id": "uuid"     // revoke specific
  // OR "session_id": "uuid"        // revoke by ID
  // OR "revoke_all": true          // revoke all active sessions
}
```

- Marks session as revoked (`revoked_at = NOW()`)
- Clears observer cookies
- Emits audit entry for session end

### Auto-Expire

Sessions expire after 4 hours (`expires_at`). The middleware checks the cookie but the backend verifies session validity. Expired sessions are treated as inactive.

## View Profiles

The `view_profile` determines what data surfaces are visible during observation:

| Profile | Sees | Use Case |
|---------|------|----------|
| `owner` | Everything | Full workspace audit |
| `manager` | Most data, some restrictions | Manager perspective |
| `collaborator` | Performance, metrics, limited areas | Limited perspective |
| `mentee` | Dashboard, academy, workflow only | Student perspective |

The view_profile maps to the permission system (`resolvePermissions`) but **never grants write access**. Even with `owner` profile, all mutations are blocked.

## Database Schema

### `observer_sessions`

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| root_owner_user_id | UUID | FK to auth.users — the root owner |
| target_workspace_id | UUID | FK to workspaces — the observed tenant |
| view_profile | TEXT | owner/manager/collaborator/mentee/custom |
| mode | TEXT | Always 'read_only' (CHECK constraint) |
| reason | TEXT | Optional description |
| ip | TEXT | Client IP |
| user_agent | TEXT | Client user agent |
| created_at | TIMESTAMPTZ | Session start |
| expires_at | TIMESTAMPTZ | Auto-expiry (default: +4h) |
| revoked_at | TIMESTAMPTZ | Manual revocation timestamp |

RLS: Only `service_role` can access. Tenant users have zero visibility.

### `observer_audit_log`

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| session_id | UUID | FK to observer_sessions |
| actor_user_id | UUID | FK to auth.users — the observer |
| target_workspace_id | UUID | FK to workspaces |
| view_profile | TEXT | Active view profile |
| route_accessed | TEXT | The API route path |
| http_method | TEXT | GET/POST/PUT/PATCH/DELETE |
| resource_type | TEXT | Optional: influencer, order, etc. |
| resource_id | TEXT | Optional: specific resource ID |
| mutation_blocked | BOOLEAN | True if a write was blocked |
| reason | TEXT | Optional: why the entry was logged |
| duration_ms | INTEGER | Optional: request duration |
| timestamp | TIMESTAMPTZ | Entry creation time |

RLS: Only `service_role` can access. Internal platform audit only.

## Security Guarantees

1. **No membership**: The root owner is NEVER inserted into `workspace_members`. Observer sessions live in a separate table.
2. **Server-side enforcement**: Mutation blocking happens in middleware, not just UI. Even direct API calls are blocked.
3. **Cookie isolation**: Observer mode uses its own cookies (`observer_session_id`, `observer_target_workspace_id`), separate from the impersonation cookie.
4. **RLS isolation**: Both `observer_sessions` and `observer_audit_log` are only accessible via `service_role`. Tenant users cannot see them via any Supabase client.
5. **Audit completeness**: Every request in observer mode generates an audit entry, including blocked mutations.
