-- ═══════════════════════════════════════════════════════════════════════
-- Migration v43 — Pipeline / Kanban / Ads Monitorados Core
-- Onda 4: Boards, cards, card events, ad usage flags.
-- ═══════════════════════════════════════════════════════════════════════

-- ── 1. pipeline_boards ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS pipeline_boards (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name          text NOT NULL,
  scope         text NOT NULL DEFAULT 'creators'
    CHECK (scope IN ('creators', 'mentions', 'ads', 'campaigns', 'general')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_pipeline_boards_ws ON pipeline_boards(workspace_id);
CREATE UNIQUE INDEX idx_pipeline_boards_ws_scope ON pipeline_boards(workspace_id, scope);

-- ── 2. pipeline_cards ────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS pipeline_cards (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  board_id      uuid NOT NULL REFERENCES pipeline_boards(id) ON DELETE CASCADE,
  stage         text NOT NULL DEFAULT 'inbox'
    CHECK (stage IN ('inbox','triage','shortlisted','contacted','negotiating','approved','active','archived')),
  entity_type   text NOT NULL
    CHECK (entity_type IN ('creator','mention','post','ad','campaign','alert')),
  entity_id     text NOT NULL,
  title         text NOT NULL,
  subtitle      text,
  priority      text NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('critical','high','medium','low')),
  status        text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open','in_progress','done','cancelled')),
  score         real DEFAULT 0,
  metadata_json jsonb DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_pipeline_cards_board ON pipeline_cards(board_id);
CREATE INDEX idx_pipeline_cards_ws ON pipeline_cards(workspace_id);
CREATE INDEX idx_pipeline_cards_stage ON pipeline_cards(board_id, stage);
CREATE INDEX idx_pipeline_cards_entity ON pipeline_cards(entity_type, entity_id);
CREATE UNIQUE INDEX idx_pipeline_cards_board_entity ON pipeline_cards(board_id, entity_type, entity_id);

-- ── 3. pipeline_card_events ──────────────────────────────────────────

CREATE TABLE IF NOT EXISTS pipeline_card_events (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  card_id       uuid NOT NULL REFERENCES pipeline_cards(id) ON DELETE CASCADE,
  event_type    text NOT NULL
    CHECK (event_type IN ('created','moved','status_changed','priority_changed','scored','note_added','linked','unlinked')),
  from_stage    text,
  to_stage      text,
  actor_id      text,
  payload_json  jsonb DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_pipeline_card_events_card ON pipeline_card_events(card_id);
CREATE INDEX idx_pipeline_card_events_ws ON pipeline_card_events(workspace_id);

-- ── 4. ad_usage_flags ────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS ad_usage_flags (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  entity_type   text NOT NULL
    CHECK (entity_type IN ('creator','mention','post')),
  entity_id     text NOT NULL,
  ad_platform   text NOT NULL DEFAULT 'meta'
    CHECK (ad_platform IN ('meta','google','tiktok','other')),
  external_ad_id text,
  campaign_name  text,
  adset_name     text,
  ad_name        text,
  status         text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active','paused','ended','removed')),
  observed_at    timestamptz NOT NULL DEFAULT now(),
  metadata_json  jsonb DEFAULT '{}',
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_ad_usage_flags_ws ON ad_usage_flags(workspace_id);
CREATE INDEX idx_ad_usage_flags_entity ON ad_usage_flags(entity_type, entity_id);
CREATE UNIQUE INDEX idx_ad_usage_flags_ws_entity_ad ON ad_usage_flags(workspace_id, entity_type, entity_id, ad_platform, external_ad_id);

-- ── RLS ──────────────────────────────────────────────────────────────

ALTER TABLE pipeline_boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE pipeline_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE pipeline_card_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE ad_usage_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service_role_all" ON pipeline_boards FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON pipeline_cards FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON pipeline_card_events FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON ad_usage_flags FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "ws_member_access" ON pipeline_boards FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
CREATE POLICY "ws_member_access" ON pipeline_cards FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
CREATE POLICY "ws_member_access" ON pipeline_card_events FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
CREATE POLICY "ws_member_access" ON ad_usage_flags FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
