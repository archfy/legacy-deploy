-- migration_v40: Social Listening Onda 2 — ingest events (dedup/idempotency)

CREATE TABLE IF NOT EXISTS social_ingest_events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  event_key TEXT NOT NULL,
  source_type TEXT DEFAULT 'post',
  status TEXT DEFAULT 'processed' CHECK (status IN ('processed', 'failed', 'skipped')),
  metadata JSONB DEFAULT '{}',
  processed_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(workspace_id, platform, event_key)
);

CREATE INDEX IF NOT EXISTS idx_social_ingest_events_ws_key
  ON social_ingest_events (workspace_id, event_key);
CREATE INDEX IF NOT EXISTS idx_social_ingest_events_ws_processed
  ON social_ingest_events (workspace_id, processed_at DESC);

-- Add scan tracking columns to social_watchlists
DO $$ BEGIN
  ALTER TABLE social_watchlists ADD COLUMN IF NOT EXISTS last_scan_at TIMESTAMPTZ;
  ALTER TABLE social_watchlists ADD COLUMN IF NOT EXISTS last_scan_status TEXT DEFAULT 'never';
  ALTER TABLE social_watchlists ADD COLUMN IF NOT EXISTS last_scan_mentions_count INTEGER DEFAULT 0;
  ALTER TABLE social_watchlists ADD COLUMN IF NOT EXISTS last_scan_error TEXT;
  ALTER TABLE social_watchlists ADD COLUMN IF NOT EXISTS scan_cursor TEXT DEFAULT '';
END $$;

-- RLS
ALTER TABLE social_ingest_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all" ON social_ingest_events FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "ws_member_access" ON social_ingest_events FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
