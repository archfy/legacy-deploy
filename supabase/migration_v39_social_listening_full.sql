-- migration_v39: Social Listening Full — watchlists, alerts, comments
-- Extends v33 (social_mentions, social_listening_config) with the complete
-- social listening domain from the donor system.

-- ═══════════════════════════════════════════════════════════════════════
-- 1. WATCHLISTS
-- ═══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS social_watchlists (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(workspace_id, name)
);

CREATE INDEX IF NOT EXISTS idx_social_watchlists_ws_status
  ON social_watchlists (workspace_id, status);

-- ═══════════════════════════════════════════════════════════════════════
-- 2. WATCH KEYWORDS
-- ═══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS social_watch_keywords (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  watchlist_id UUID NOT NULL REFERENCES social_watchlists(id) ON DELETE CASCADE,
  keyword TEXT NOT NULL,
  match_type TEXT DEFAULT 'contains' CHECK (match_type IN ('contains', 'exact', 'regex')),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_social_watch_keywords_wl
  ON social_watch_keywords (watchlist_id);

-- ═══════════════════════════════════════════════════════════════════════
-- 3. WATCH CREATORS
-- ═══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS social_watch_creators (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  watchlist_id UUID NOT NULL REFERENCES social_watchlists(id) ON DELETE CASCADE,
  external_creator_id TEXT,
  platform TEXT DEFAULT 'instagram',
  handle TEXT NOT NULL,
  display_name TEXT DEFAULT '',
  monitor_type TEXT DEFAULT 'all' CHECK (monitor_type IN ('all', 'mentions_only', 'posts_only')),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(watchlist_id, handle)
);

-- ═══════════════════════════════════════════════════════════════════════
-- 4. ENRICH social_mentions (add sentiment, mention_type expansion)
-- Already exists from v33, add columns if missing
-- ═══════════════════════════════════════════════════════════════════════

DO $$ BEGIN
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS sentiment TEXT;
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS matched_term TEXT;
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS context TEXT DEFAULT '';
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS source_url TEXT;
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS creator_username TEXT;
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS watchlist_id UUID REFERENCES social_watchlists(id) ON DELETE SET NULL;
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS source_type TEXT DEFAULT 'post';
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS external_post_id TEXT;
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS external_creator_id TEXT;
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS creator_handle TEXT;
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS creator_name TEXT;
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS content_text TEXT;
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS content_url TEXT;
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS engagement_count INTEGER DEFAULT 0;
  ALTER TABLE social_mentions ADD COLUMN IF NOT EXISTS raw_payload JSONB;
END $$;

CREATE INDEX IF NOT EXISTS idx_social_mentions_ws_sentiment
  ON social_mentions (workspace_id, sentiment);
CREATE INDEX IF NOT EXISTS idx_social_mentions_ws_mention_type
  ON social_mentions (workspace_id, mention_type);
CREATE INDEX IF NOT EXISTS idx_social_mentions_matched_term
  ON social_mentions (matched_term);

-- ═══════════════════════════════════════════════════════════════════════
-- 5. COMMENTS (post-level engagement with sentiment)
-- ═══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS social_comments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  mention_id UUID REFERENCES social_mentions(id) ON DELETE SET NULL,
  source_id TEXT NOT NULL,
  author_username TEXT NOT NULL,
  author_name TEXT DEFAULT '',
  text TEXT NOT NULL,
  sentiment TEXT CHECK (sentiment IN ('positive', 'negative', 'neutral') OR sentiment IS NULL),
  like_count INTEGER DEFAULT 0,
  is_reply BOOLEAN DEFAULT FALSE,
  parent_id TEXT,
  published_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(workspace_id, source_id)
);

CREATE INDEX IF NOT EXISTS idx_social_comments_ws_mention
  ON social_comments (workspace_id, mention_id);
CREATE INDEX IF NOT EXISTS idx_social_comments_sentiment
  ON social_comments (sentiment);
CREATE INDEX IF NOT EXISTS idx_social_comments_published
  ON social_comments (workspace_id, published_at DESC);

-- ═══════════════════════════════════════════════════════════════════════
-- 6. ALERT RULES
-- ═══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS social_alert_rules (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  watchlist_id UUID REFERENCES social_watchlists(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  rule_type TEXT NOT NULL CHECK (rule_type IN (
    'mention_spike', 'negative_sentiment', 'competitor_mention', 'creator_volume'
  )),
  severity TEXT DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'critical')),
  config_json JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT TRUE,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_social_alert_rules_ws_active
  ON social_alert_rules (workspace_id, is_active);

-- ═══════════════════════════════════════════════════════════════════════
-- 7. ALERTS
-- ═══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS social_alerts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  watchlist_id UUID REFERENCES social_watchlists(id) ON DELETE SET NULL,
  mention_id UUID REFERENCES social_mentions(id) ON DELETE SET NULL,
  alert_rule_id UUID REFERENCES social_alert_rules(id) ON DELETE SET NULL,
  rule_code TEXT,
  severity TEXT DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  title TEXT NOT NULL,
  message TEXT DEFAULT '',
  data JSONB DEFAULT '{}',
  status TEXT DEFAULT 'unread' CHECK (status IN ('unread', 'read', 'dismissed')),
  triggered_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_social_alerts_ws_status
  ON social_alerts (workspace_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_social_alerts_ws_severity
  ON social_alerts (workspace_id, severity);

-- ═══════════════════════════════════════════════════════════════════════
-- 8. RLS POLICIES
-- ═══════════════════════════════════════════════════════════════════════

ALTER TABLE social_watchlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_watch_keywords ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_watch_creators ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_alert_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_alerts ENABLE ROW LEVEL SECURITY;

-- Service role access for all new tables
CREATE POLICY "service_role_all" ON social_watchlists FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON social_watch_keywords FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON social_watch_creators FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON social_comments FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON social_alert_rules FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "service_role_all" ON social_alerts FOR ALL USING (auth.role() = 'service_role');

-- Workspace member access
CREATE POLICY "ws_member_access" ON social_watchlists FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
CREATE POLICY "ws_member_access" ON social_watch_keywords FOR ALL USING (
  watchlist_id IN (SELECT id FROM social_watchlists WHERE workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true
  ))
);
CREATE POLICY "ws_member_access" ON social_watch_creators FOR ALL USING (
  watchlist_id IN (SELECT id FROM social_watchlists WHERE workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true
  ))
);
CREATE POLICY "ws_member_access" ON social_comments FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
CREATE POLICY "ws_member_access" ON social_alert_rules FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
CREATE POLICY "ws_member_access" ON social_alerts FOR ALL USING (
  workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND is_active = true)
);
