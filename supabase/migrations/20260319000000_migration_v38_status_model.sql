-- ═══════════════════════════════════════════════════════════════════════
-- migration_v38_status_model.sql
-- Alinha status livre em workspace_integrations ao status-model oficial
-- Referência: lib/integrations/status-model.ts (INTEGRATION_STATUSES)
-- ═══════════════════════════════════════════════════════════════════════

-- §1  Migrar valores legados para status-model oficial
UPDATE public.workspace_integrations SET status = 'connected_ready'       WHERE status = 'active';
UPDATE public.workspace_integrations SET status = 'connected_unconfigured' WHERE status = 'pending_account';
UPDATE public.workspace_integrations SET status = 'not_connected'         WHERE status = 'inactive';
UPDATE public.workspace_integrations SET status = 'not_connected'         WHERE status IS NULL;

-- §2  Adicionar CHECK constraint para enforcement do enum
-- Valores válidos: os 10 estados oficiais do status-model
ALTER TABLE public.workspace_integrations
  DROP CONSTRAINT IF EXISTS workspace_integrations_status_check;

ALTER TABLE public.workspace_integrations
  ADD CONSTRAINT workspace_integrations_status_check
  CHECK (status IN (
    'not_connected',
    'connected_unconfigured',
    'connected_ready',
    'token_expired',
    'sync_in_progress',
    'sync_ok',
    'sync_error_transient',
    'sync_error_permanent',
    'webhook_only',
    'disabled'
  ));

-- §3  Alterar default de 'active' para 'not_connected'
ALTER TABLE public.workspace_integrations
  ALTER COLUMN status SET DEFAULT 'not_connected';

-- §4  Webhook dedup table — replay protection
CREATE TABLE IF NOT EXISTS public.webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  event_id text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE(provider, event_id)
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_cleanup
  ON public.webhook_events (processed_at);

ALTER TABLE public.webhook_events DISABLE ROW LEVEL SECURITY;
