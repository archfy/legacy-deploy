import fs from 'node:fs'
import path from 'node:path'

const rootDir = process.cwd()
const supabaseDir = path.join(rootDir, 'supabase')
const migrationsDir = path.join(supabaseDir, 'migrations')

const orderedSqlFiles = [
  'migration_v2.sql',
  'migration_v3.sql',
  'migration_v4.sql',
  'migration_v5.sql',
  'migration_v6.sql',
  'migration_v7.sql',
  'migration_v8.sql',
  'migration_v9.sql',
  'migration_v10.sql',
  'migration_v11.sql',
  'migration_v11_fix.sql',
  'migration_v12.sql',
  'migration_v13.sql',
  'migration_v13_data.sql',
  'migration_v14.sql',
  'migration_v15.sql',
  'migration_v15_patch.sql',
  'migration_v16.sql',
  'migration_v17.sql',
  'migration_v18.sql',
  'migration_v19.sql',
  'migration_v20.sql',
  'migration_v21.sql',
  'migration_v22.sql',
  'migration_v23_performance_rpc.sql',
  'migration_v24_sequences_cost.sql',
  'migration_v25_utm.sql',
  'migration_v26_sales_forecast.sql',
  'migration_v27_business_plan.sql',
  'migration_v28_sales_forecast_v2.sql',
  'migration_v29_realizado_manual.sql',
  'migration_ga4.sql',
  'migration_v30_indexes.sql',
  'migration_v31_access_control.sql',
  'migration_v32_marketplace_consolidated.sql',
  'migration_security.sql',
  'migration_v34_media_plan_variants.sql',
  'migration_v35_super_admin_and_academy_consistency.sql',
]

const bootstrapSql = `-- Local preview bootstrap for legacy tables missing from tracked migrations.
-- This file is generated. Do not edit by hand.
-- Social listening is intentionally excluded from the local flow.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin', 'cx', 'financial', 'mentor')),
  admin_role text NOT NULL DEFAULT 'admin',
  avatar_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, role, admin_role, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'name', split_part(COALESCE(NEW.email, ''), '@', 1), 'Novo usuario'),
    'student',
    'admin',
    true
  )
  ON CONFLICT (id) DO UPDATE
  SET
    email = EXCLUDED.email,
    name = COALESCE(NULLIF(EXCLUDED.name, ''), public.profiles.name),
    updated_at = NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.workspace_members (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'viewer' CHECK (role IN ('owner', 'admin', 'manager', 'collaborator', 'viewer')),
  is_active boolean NOT NULL DEFAULT true,
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  joined_at timestamptz NOT NULL DEFAULT NOW(),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, user_id)
);

ALTER TABLE public.workspace_members DISABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  thumbnail_url text,
  order_index integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  content_type text NOT NULL DEFAULT 'course' CHECK (content_type IN ('course', 'masterclass', 'webinar')),
  category text NOT NULL DEFAULT 'mentoria',
  min_plan text NOT NULL DEFAULT 'free' CHECK (min_plan IN ('free', 'tracao', 'club')),
  webinar_open_to_all boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_modules_updated_at ON public.modules;
CREATE TRIGGER update_modules_updated_at
  BEFORE UPDATE ON public.modules
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.modules DISABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  video_url text,
  video_type text CHECK (video_type IN ('youtube', 'panda')),
  duration_minutes integer NOT NULL DEFAULT 0,
  order_index integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_lessons_updated_at ON public.lessons;
CREATE TRIGGER update_lessons_updated_at
  BEFORE UPDATE ON public.lessons
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE INDEX IF NOT EXISTS idx_lessons_module_order ON public.lessons(module_id, order_index);
ALTER TABLE public.lessons DISABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid REFERENCES public.lessons(id) ON DELETE CASCADE,
  module_id uuid REFERENCES public.modules(id) ON DELETE CASCADE,
  title text NOT NULL,
  file_url text NOT NULL,
  file_size_kb integer,
  created_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_materials_lesson ON public.materials(lesson_id);
CREATE INDEX IF NOT EXISTS idx_materials_module ON public.materials(module_id);
ALTER TABLE public.materials DISABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.lesson_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  completed_at timestamptz NOT NULL DEFAULT NOW(),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_lesson_progress_user ON public.lesson_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_lesson_progress_lesson ON public.lesson_progress(lesson_id);
ALTER TABLE public.lesson_progress DISABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.workspace_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  provider text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,
  account_id text,
  account_name text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_sync timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, provider)
);

DROP TRIGGER IF EXISTS update_workspace_integrations_updated_at ON public.workspace_integrations;
CREATE TRIGGER update_workspace_integrations_updated_at
  BEFORE UPDATE ON public.workspace_integrations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TABLE IF NOT EXISTS public.shopify_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  shop_domain text NOT NULL UNIQUE,
  access_token text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_shopify_integrations_updated_at ON public.shopify_integrations;
CREATE TRIGGER update_shopify_integrations_updated_at
  BEFORE UPDATE ON public.shopify_integrations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TABLE IF NOT EXISTS public.ads_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  provider text NOT NULL,
  date date NOT NULL,
  campaign_id text,
  campaign_name text,
  adset_id text,
  adset_name text,
  spend numeric(12,2) NOT NULL DEFAULT 0,
  impressions integer NOT NULL DEFAULT 0,
  clicks integer NOT NULL DEFAULT 0,
  conversions integer NOT NULL DEFAULT 0,
  revenue numeric(12,2) NOT NULL DEFAULT 0,
  cpm numeric(12,4) NOT NULL DEFAULT 0,
  cpc numeric(12,4) NOT NULL DEFAULT 0,
  ctr numeric(12,4) NOT NULL DEFAULT 0,
  roas numeric(12,4) NOT NULL DEFAULT 0,
  page_views integer NOT NULL DEFAULT 0,
  outbound_clicks integer NOT NULL DEFAULT 0,
  add_to_cart integer NOT NULL DEFAULT 0,
  initiate_checkout integer NOT NULL DEFAULT 0,
  add_payment_info integer NOT NULL DEFAULT 0,
  synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ecommerce_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  provider text NOT NULL,
  date date NOT NULL,
  revenue numeric(12,2) NOT NULL DEFAULT 0,
  orders integer NOT NULL DEFAULT 0,
  items_sold integer NOT NULL DEFAULT 0,
  avg_ticket numeric(12,2) NOT NULL DEFAULT 0,
  sessions integer NOT NULL DEFAULT 0,
  conversion_rate numeric(12,4) NOT NULL DEFAULT 0,
  synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, provider, date)
);

CREATE TABLE IF NOT EXISTS public.yampi_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  order_id text NOT NULL,
  date date NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  payment_method text,
  coupon_code text,
  state text,
  revenue numeric(12,2) NOT NULL DEFAULT 0,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  free_shipping boolean NOT NULL DEFAULT false,
  synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, order_id)
);

CREATE TABLE IF NOT EXISTS public.yampi_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  date date NOT NULL,
  revenue numeric(12,2) NOT NULL DEFAULT 0,
  orders integer NOT NULL DEFAULT 0,
  avg_ticket numeric(12,2) NOT NULL DEFAULT 0,
  checkout_conversion numeric(12,4) NOT NULL DEFAULT 0,
  pix_approval_rate numeric(12,4) NOT NULL DEFAULT 0,
  cancellation_rate numeric(12,4) NOT NULL DEFAULT 0,
  synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, date)
);

CREATE TABLE IF NOT EXISTS public.ml_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  order_id text NOT NULL,
  date date NOT NULL,
  status text NOT NULL DEFAULT 'unknown',
  revenue numeric(12,2) NOT NULL DEFAULT 0,
  shipping_cost numeric(12,2) NOT NULL DEFAULT 0,
  marketplace_fee numeric(12,2) NOT NULL DEFAULT 0,
  net_revenue numeric(12,2) NOT NULL DEFAULT 0,
  ml_commission numeric(12,2) NOT NULL DEFAULT 0,
  ml_fixed_fee numeric(12,2) NOT NULL DEFAULT 0,
  ml_financing_fee numeric(12,2) NOT NULL DEFAULT 0,
  frete_custo numeric(12,2) NOT NULL DEFAULT 0,
  net_revenue_full numeric(12,2) NOT NULL DEFAULT 0,
  payment_method text,
  payment_status text,
  buyer_id text,
  buyer_nickname text,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  shipping_id text,
  currency text NOT NULL DEFAULT 'BRL',
  created_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, order_id)
);

CREATE TABLE IF NOT EXISTS public.ml_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  item_id text NOT NULL,
  sku text,
  title text,
  available_qty integer NOT NULL DEFAULT 0,
  total_qty integer NOT NULL DEFAULT 0,
  sold_qty integer NOT NULL DEFAULT 0,
  price numeric(12,2) NOT NULL DEFAULT 0,
  inventory_id text,
  logistic_type text,
  health numeric(6,3),
  listing_type_id text,
  thumbnail text,
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, item_id)
);

CREATE TABLE IF NOT EXISTS public.ml_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  claim_id text NOT NULL,
  order_id text,
  type text,
  status text,
  reason text,
  amount numeric(12,2) NOT NULL DEFAULT 0,
  resolution_type text,
  resolution_status text,
  created_at_ml timestamptz,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, claim_id)
);

CREATE TABLE IF NOT EXISTS public.ml_finance_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  operation_id text NOT NULL,
  date date NOT NULL,
  type text,
  status text,
  amount numeric(12,2) NOT NULL DEFAULT 0,
  net_amount numeric(12,2) NOT NULL DEFAULT 0,
  fee_amount numeric(12,2) NOT NULL DEFAULT 0,
  description text,
  reference_id text,
  currency text NOT NULL DEFAULT 'BRL',
  created_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, operation_id)
);

CREATE TABLE IF NOT EXISTS public.ml_finances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  finance_id text,
  date date,
  status text,
  amount numeric(12,2) NOT NULL DEFAULT 0,
  description text,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, finance_id)
);

CREATE TABLE IF NOT EXISTS public.ml_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  item_id text NOT NULL,
  title text,
  available_qty integer NOT NULL DEFAULT 0,
  sold_qty integer NOT NULL DEFAULT 0,
  price numeric(12,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, item_id)
);

CREATE TABLE IF NOT EXISTS public.influencer_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  influencer_id uuid,
  order_id text,
  coupon_code text,
  date date,
  status text NOT NULL DEFAULT 'pending',
  revenue numeric(12,2) NOT NULL DEFAULT 0,
  source text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_influencer_orders_workspace ON public.influencer_orders(workspace_id);
CREATE INDEX IF NOT EXISTS idx_influencer_orders_influencer ON public.influencer_orders(influencer_id);

CREATE TABLE IF NOT EXISTS public.influencer_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  influencer_id uuid NOT NULL,
  sequence_number integer NOT NULL DEFAULT 1,
  scheduled_date date NOT NULL,
  content_type text,
  description text,
  status text NOT NULL DEFAULT 'pending',
  published_at timestamptz,
  cost numeric(12,2) NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_influencer_sequences_workspace ON public.influencer_sequences(workspace_id);
CREATE INDEX IF NOT EXISTS idx_influencer_sequences_influencer ON public.influencer_sequences(influencer_id);

CREATE TABLE IF NOT EXISTS public.marketplace_manual_costs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  reference_date date NOT NULL DEFAULT CURRENT_DATE,
  channel text,
  cost_type text,
  description text,
  amount numeric(12,2) NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_marketplace_manual_costs_workspace ON public.marketplace_manual_costs(workspace_id);
`

function ensureOrderedSources() {
  const missing = orderedSqlFiles.filter((filename) => !fs.existsSync(path.join(supabaseDir, filename)))
  if (missing.length > 0) {
    throw new Error(`Missing SQL source files: ${missing.join(', ')}`)
  }
}

function resetMigrationsDir() {
  fs.mkdirSync(migrationsDir, { recursive: true })
  for (const entry of fs.readdirSync(migrationsDir)) {
    if (entry.endsWith('.sql')) {
      fs.rmSync(path.join(migrationsDir, entry), { force: true })
    }
  }
}

function writeBootstrap() {
  fs.writeFileSync(path.join(migrationsDir, '20260318000000_local_bootstrap.sql'), bootstrapSql)
}

function writeOrderedCopies() {
  orderedSqlFiles.forEach((filename, index) => {
    const sequence = String(index + 1).padStart(4, '0')
    const target = path.join(
      migrationsDir,
      `2026031800${sequence}_${filename.replace(/\.sql$/i, '')}.sql`,
    )
    const source = path.join(supabaseDir, filename)
    let content = fs.readFileSync(source, 'utf8')
    if (filename === 'migration_v2.sql') {
      content = content.replace(
        'CREATE TABLE public.workspace_members (',
        'CREATE TABLE IF NOT EXISTS public.workspace_members (',
      )
    }
    fs.writeFileSync(target, content)
  })
}

ensureOrderedSources()
resetMigrationsDir()
writeBootstrap()
writeOrderedCopies()

console.log(`Generated local Supabase migrations in ${migrationsDir}`)
console.log('Excluded from local flow: migration_v33_social_listening.sql')
