-- ═══════════════════════════════════════════════════════════════════════
-- mutation_receipts — server-side idempotency for Bloco 3 mutations.
-- Every successful mutation records a receipt keyed by content hash.
-- Replay detection: same (workspace_id, domain, action, content_hash)
-- within TTL → return cached response, skip re-execution.
-- ═══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS mutation_receipts (
  id             uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id   text NOT NULL,
  domain         text NOT NULL,          -- 'performance' | 'influencers'
  action         text NOT NULL,          -- 'save_goals' | 'create_influencer' | 'create_coupon' | ...
  operation_id   text NOT NULL,          -- server-generated operation ID
  content_hash   text NOT NULL,          -- deterministic hash of the mutation payload
  status         text NOT NULL DEFAULT 'succeeded',  -- 'succeeded' | 'failed'
  response_data  jsonb,                  -- cached response payload for replay
  created_at     timestamptz DEFAULT now(),
  expires_at     timestamptz DEFAULT (now() + interval '5 minutes'),

  -- Unique constraint: same workspace + domain + action + content = idempotent
  CONSTRAINT uq_mutation_receipt UNIQUE (workspace_id, domain, action, content_hash)
);

-- Index for fast lookup
CREATE INDEX IF NOT EXISTS idx_mutation_receipts_lookup
  ON mutation_receipts (workspace_id, domain, action, content_hash)
  WHERE expires_at > now();

-- Auto-cleanup: delete expired receipts (run via cron or pg_cron)
-- For now, the lookup query filters by expires_at.
