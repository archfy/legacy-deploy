-- migration_v41: Social Listening — calibration, incidents, rate limit persistence

-- ═══════════════════════════════════════════════════════════════════════
-- 1. CALIBRATION HISTORY — records telemetry snapshots for threshold tuning
-- ═══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS social_calibration_snapshots (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  platform TEXT NOT NULL DEFAULT 'instagram',
  snapshot_date DATE NOT NULL DEFAULT CURRENT_DATE,
  watchlists_scanned INTEGER DEFAULT 0,
  mentions_created INTEGER DEFAULT 0,
  mentions_skipped INTEGER DEFAULT 0,
  comments_ingested INTEGER DEFAULT 0,
  alerts_triggered INTEGER DEFAULT 0,
  errors_count INTEGER DEFAULT 0,
  avg_scan_duration_ms INTEGER DEFAULT 0,
  dedup_hit_rate NUMERIC(5,4) DEFAULT 0,
  active_watchlists INTEGER DEFAULT 0,
  connector_ready BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(workspace_id, platform, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_social_calibration_ws_date
  ON social_calibration_snapshots (workspace_id, snapshot_date DESC);

-- ═══════════════════════════════════════════════════════════════════════
-- 2. INCIDENT COUNTERS — tracks SL-* operational alert incidents
-- ═══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS social_incidents (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  alert_code TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('warning', 'critical')),
  title TEXT NOT NULL,
  message TEXT DEFAULT '',
  data JSONB DEFAULT '{}',
  resolved BOOLEAN DEFAULT FALSE,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_social_incidents_ws_code
  ON social_incidents (workspace_id, alert_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_social_incidents_ws_unresolved
  ON social_incidents (workspace_id, resolved, created_at DESC);

-- ═══════════════════════════════════════════════════════════════════════
-- 3. RATE LIMIT STATE — persists counters between restarts
-- ═══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS social_rate_limit_state (
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  window_start TIMESTAMPTZ NOT NULL,
  request_count INTEGER DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (workspace_id)
);

-- ═══════════════════════════════════════════════════════════════════════
-- 4. RLS
-- ═══════════════════════════════════════════════════════════════════════

ALTER TABLE social_calibration_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_rate_limit_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service_role_all" ON social_calibration_snapshots FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON social_incidents FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON social_rate_limit_state FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "ws_member_access" ON social_calibration_snapshots FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
CREATE POLICY "ws_member_access" ON social_incidents FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
CREATE POLICY "ws_member_access" ON social_rate_limit_state FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
