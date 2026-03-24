-- ═══════════════════════════════════════════════════════════════════════
-- Migration v42 — Creator Intelligence Core
-- Onda 3: Creator profiles, health scores, media kits, campaign briefs, matches.
-- Depends on: workspaces (workspace_id FK)
-- ═══════════════════════════════════════════════════════════════════════

-- ── 1. creator_profiles ──────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS creator_profiles (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  canonical_name text NOT NULL,
  primary_platform text NOT NULL DEFAULT 'instagram',
  primary_handle text NOT NULL,
  display_name  text,
  avatar_url    text,
  bio           text,
  country       text,
  language      text DEFAULT 'pt-BR',
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_creator_profiles_workspace ON creator_profiles(workspace_id);
CREATE UNIQUE INDEX idx_creator_profiles_ws_handle ON creator_profiles(workspace_id, primary_platform, primary_handle);

-- ── 2. creator_platform_profiles ─────────────────────────────────────

CREATE TABLE IF NOT EXISTS creator_platform_profiles (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id           uuid NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  platform             text NOT NULL,
  external_creator_id  text,
  handle               text NOT NULL,
  display_name         text,
  followers_count      bigint DEFAULT 0,
  engagement_rate      real DEFAULT 0,
  avg_views            bigint DEFAULT 0,
  avg_likes            bigint DEFAULT 0,
  avg_comments         bigint DEFAULT 0,
  raw_payload          jsonb DEFAULT '{}',
  updated_at           timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_creator_platform_profiles_creator ON creator_platform_profiles(creator_id);
CREATE UNIQUE INDEX idx_creator_platform_profiles_uniq ON creator_platform_profiles(creator_id, platform, handle);

-- ── 3. creator_health_scores ─────────────────────────────────────────

CREATE TABLE IF NOT EXISTS creator_health_scores (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id    uuid NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  score         real NOT NULL DEFAULT 0,
  tier          text NOT NULL DEFAULT 'unknown'
    CHECK (tier IN ('excellent', 'good', 'average', 'poor', 'unknown')),
  signals_json  jsonb NOT NULL DEFAULT '{}',
  computed_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_creator_health_scores_creator ON creator_health_scores(creator_id);
CREATE INDEX idx_creator_health_scores_ws ON creator_health_scores(workspace_id);
CREATE INDEX idx_creator_health_scores_tier ON creator_health_scores(workspace_id, tier);

-- ── 4. creator_media_kits ────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS creator_media_kits (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id            uuid NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  workspace_id          uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  headline              text,
  short_bio             text,
  categories            text[] DEFAULT '{}',
  audience_summary      text,
  platform_summary_json jsonb DEFAULT '[]',
  links_json            jsonb DEFAULT '[]',
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_creator_media_kits_creator ON creator_media_kits(creator_id);

-- ── 5. campaign_briefs ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS campaign_briefs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id    uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name            text NOT NULL,
  objective       text,
  target_audience text,
  platforms       text[] DEFAULT '{}',
  categories      text[] DEFAULT '{}',
  tone            text,
  budget_range    text,
  must_have       text,
  nice_to_have    text,
  status          text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'completed', 'cancelled')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_campaign_briefs_ws ON campaign_briefs(workspace_id);
CREATE INDEX idx_campaign_briefs_status ON campaign_briefs(workspace_id, status);

-- ── 6. creator_matches ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS creator_matches (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  brief_id      uuid NOT NULL REFERENCES campaign_briefs(id) ON DELETE CASCADE,
  creator_id    uuid NOT NULL REFERENCES creator_profiles(id) ON DELETE CASCADE,
  score         real NOT NULL DEFAULT 0,
  reasons_json  jsonb NOT NULL DEFAULT '[]',
  computed_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_creator_matches_brief ON creator_matches(brief_id);
CREATE INDEX idx_creator_matches_ws ON creator_matches(workspace_id);
CREATE UNIQUE INDEX idx_creator_matches_brief_creator ON creator_matches(brief_id, creator_id);

-- ── RLS ──────────────────────────────────────────────────────────────

ALTER TABLE creator_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE creator_platform_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE creator_health_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE creator_media_kits ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_briefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE creator_matches ENABLE ROW LEVEL SECURITY;

-- Service role: full access (used by admin client in API routes)
CREATE POLICY "service_role_all" ON creator_profiles FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON creator_platform_profiles FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON creator_health_scores FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON creator_media_kits FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON campaign_briefs FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON creator_matches FOR ALL USING (auth.role() = 'service_role');

-- Workspace member access: users can only access data in their workspace
CREATE POLICY "ws_member_access" ON creator_profiles FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
CREATE POLICY "ws_member_access" ON creator_platform_profiles FOR ALL USING (
  creator_id IN (SELECT id FROM creator_profiles WHERE workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true
  ))
);
CREATE POLICY "ws_member_access" ON creator_health_scores FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
CREATE POLICY "ws_member_access" ON creator_media_kits FOR ALL USING (
  creator_id IN (SELECT id FROM creator_profiles WHERE workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true
  ))
);
CREATE POLICY "ws_member_access" ON campaign_briefs FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
CREATE POLICY "ws_member_access" ON creator_matches FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);

-- ── UNIQUE constraints (must match onConflict in db.ts) ─────────────

-- creator_profiles: UNIQUE(workspace_id, primary_platform, primary_handle)  → idx_creator_profiles_ws_handle above
-- creator_platform_profiles: UNIQUE(creator_id, platform, handle)           → idx_creator_platform_profiles_uniq above
-- creator_media_kits: UNIQUE(creator_id)                                    → idx_creator_media_kits_creator above
-- creator_matches: UNIQUE(brief_id, creator_id)                             → idx_creator_matches_brief_creator above
