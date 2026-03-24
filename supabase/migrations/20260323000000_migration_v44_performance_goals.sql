-- ═══════════════════════════════════════════════════════════════════════
-- Migration v44: workspace_performance_goals
-- Persists monthly performance goals per workspace.
-- Replaces localStorage as truth source (GAP F1).
-- ═══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS workspace_performance_goals (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  year          INTEGER NOT NULL,
  month         INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),

  -- Goal values
  meta_receita       NUMERIC(14,2) NOT NULL DEFAULT 0,
  meta_investimento  NUMERIC(14,2) NOT NULL DEFAULT 0,
  meta_cps           NUMERIC(10,2) NOT NULL DEFAULT 0,
  meta_conversao     NUMERIC(6,4)  NOT NULL DEFAULT 0,
  meta_ticket        NUMERIC(10,2) NOT NULL DEFAULT 0,
  meta_roas          NUMERIC(6,2)  NOT NULL DEFAULT 0,

  -- Context
  days_in_month      INTEGER NOT NULL DEFAULT 30,
  current_day        INTEGER NOT NULL DEFAULT 1,

  -- Timestamps
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Unique per workspace per month
  CONSTRAINT uq_workspace_performance_goals_month
    UNIQUE (workspace_id, year, month)
);

-- Index for fast lookup by workspace + period
CREATE INDEX IF NOT EXISTS idx_wpg_workspace_period
  ON workspace_performance_goals (workspace_id, year, month);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_wpg_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_wpg_updated_at ON workspace_performance_goals;
CREATE TRIGGER trg_wpg_updated_at
  BEFORE UPDATE ON workspace_performance_goals
  FOR EACH ROW
  EXECUTE FUNCTION update_wpg_updated_at();

-- RLS
ALTER TABLE workspace_performance_goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own workspace goals"
  ON workspace_performance_goals FOR SELECT
  USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Managers can write workspace goals"
  ON workspace_performance_goals FOR ALL
  USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members
    WHERE user_id = auth.uid() AND role IN ('owner', 'manager')
  ));
