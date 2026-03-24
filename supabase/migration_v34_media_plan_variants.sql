-- Migration v34: media_plans variants for media, financial and calculator flows
-- Aligns database schema with live application usage.

ALTER TABLE media_plans
  ADD COLUMN IF NOT EXISTS plan_type text NOT NULL DEFAULT 'media',
  ADD COLUMN IF NOT EXISTS data jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

UPDATE media_plans
SET
  plan_type = COALESCE(NULLIF(plan_type, ''), 'media'),
  data = COALESCE(data, '{}'::jsonb),
  metadata = COALESCE(metadata, '{}'::jsonb);

ALTER TABLE media_plans
  DROP CONSTRAINT IF EXISTS media_plans_workspace_id_year_key;

ALTER TABLE media_plans
  ADD CONSTRAINT media_plans_workspace_id_year_plan_type_key
  UNIQUE (workspace_id, year, plan_type);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'media_plans_plan_type_check'
  ) THEN
    ALTER TABLE media_plans
      ADD CONSTRAINT media_plans_plan_type_check
      CHECK (plan_type IN ('media', 'financial', 'calculator'));
  END IF;
END $$;
