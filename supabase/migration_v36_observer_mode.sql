-- migration_v36: Sovereign Observer Mode
-- Implements observer_sessions and observer_audit_log for root owner
-- read-only observation of any tenant without membership.

-- ═══ TABLE: observer_sessions ═══
CREATE TABLE IF NOT EXISTS observer_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  root_owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  view_profile TEXT NOT NULL DEFAULT 'owner'
    CHECK (view_profile IN ('owner', 'manager', 'collaborator', 'mentee', 'custom')),
  mode TEXT NOT NULL DEFAULT 'read_only'
    CHECK (mode = 'read_only'),
  reason TEXT,
  ip TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '4 hours'),
  revoked_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_observer_sessions_active
  ON observer_sessions (root_owner_user_id, target_workspace_id)
  WHERE revoked_at IS NULL AND expires_at > NOW();

CREATE INDEX IF NOT EXISTS idx_observer_sessions_target
  ON observer_sessions (target_workspace_id, created_at DESC);

COMMENT ON TABLE observer_sessions IS
  'Sovereign observer sessions. Root owner observes a tenant workspace in read-only mode without membership.';

-- ═══ TABLE: observer_audit_log ═══
CREATE TABLE IF NOT EXISTS observer_audit_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES observer_sessions(id) ON DELETE CASCADE,
  actor_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  view_profile TEXT NOT NULL,
  route_accessed TEXT NOT NULL,
  http_method TEXT NOT NULL,
  resource_type TEXT,
  resource_id TEXT,
  mutation_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  reason TEXT,
  duration_ms INTEGER,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_observer_audit_session
  ON observer_audit_log (session_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_observer_audit_target
  ON observer_audit_log (target_workspace_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_observer_audit_actor
  ON observer_audit_log (actor_user_id, timestamp DESC);

COMMENT ON TABLE observer_audit_log IS
  'Internal audit trail for sovereign observer mode. Every route access, resource read, and blocked mutation is logged.';

-- ═══ RLS: observer_sessions ═══
ALTER TABLE observer_sessions ENABLE ROW LEVEL SECURITY;

-- Only service_role can read/write observer_sessions (no tenant access)
CREATE POLICY "observer_sessions_service_role"
  ON observer_sessions FOR ALL
  USING (auth.role() = 'service_role');

-- ═══ RLS: observer_audit_log ═══
ALTER TABLE observer_audit_log ENABLE ROW LEVEL SECURITY;

-- Only service_role can read/write observer_audit_log (no tenant access)
CREATE POLICY "observer_audit_log_service_role"
  ON observer_audit_log FOR ALL
  USING (auth.role() = 'service_role');
