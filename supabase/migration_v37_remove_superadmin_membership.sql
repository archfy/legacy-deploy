-- migration_v37: Remove superadmin from workspace_members
--
-- The Sovereign Observer Mode (v36) replaces the old pattern of inserting
-- the superadmin into every workspace as owner. The root owner now observes
-- tenants via observer_sessions without membership.
--
-- This migration:
-- 1. Drops the trigger that auto-adds superadmin to new workspaces
-- 2. Drops the functions that sync superadmin memberships
-- 3. Removes existing superadmin rows from workspace_members

-- ═══ Step 1: Drop trigger ═══
DROP TRIGGER IF EXISTS on_workspace_created_attach_super_admin ON public.workspaces;

-- ═══ Step 2: Drop functions ═══
DROP FUNCTION IF EXISTS public.attach_super_admin_to_new_workspace();
DROP FUNCTION IF EXISTS public.sync_super_admin_workspace_memberships();

-- ═══ Step 3: Remove superadmin from workspace_members ═══
-- The superadmin email is 'super@xp.com' (hardcoded in lib/super-admin.ts).
-- We find their user ID from auth.users and remove all workspace_members rows.
DO $$
DECLARE
  super_user_id UUID;
BEGIN
  SELECT id INTO super_user_id
  FROM auth.users
  WHERE email = 'super@xp.com'
  LIMIT 1;

  IF super_user_id IS NOT NULL THEN
    DELETE FROM public.workspace_members
    WHERE user_id = super_user_id;

    RAISE NOTICE 'Removed superadmin (%) from all workspace_members', super_user_id;
  ELSE
    RAISE NOTICE 'Superadmin user not found — no rows to remove';
  END IF;
END $$;
