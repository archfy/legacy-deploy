-- SUPER ADMIN + Academy consistency
-- Fixes:
-- 1. Formal god-mode principal for super@xp.com.
-- 2. Global RLS bypass for that authenticated principal.
-- 3. Automatic workspace ownership sync for the super admin.
-- 4. Content invariants for Academy surfaces.

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT lower(COALESCE(auth.jwt() ->> 'email', '')) = 'super@xp.com';
$$;

COMMENT ON FUNCTION public.is_super_admin()
IS 'Retorna true apenas para o principal autenticado com email super@xp.com.';

CREATE OR REPLACE FUNCTION public.sync_super_admin_workspace_memberships()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_super_admin_id uuid;
BEGIN
  SELECT id
  INTO v_super_admin_id
  FROM public.profiles
  WHERE lower(email) = 'super@xp.com'
  LIMIT 1;

  IF v_super_admin_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.workspace_members AS wm (
    workspace_id,
    user_id,
    role,
    is_active,
    invited_by,
    joined_at
  )
  SELECT
    w.id,
    v_super_admin_id,
    'owner',
    true,
    v_super_admin_id,
    NOW()
  FROM public.workspaces w
  ON CONFLICT (workspace_id, user_id) DO UPDATE
  SET
    role = 'owner',
    is_active = true,
    invited_by = EXCLUDED.invited_by,
    joined_at = COALESCE(wm.joined_at, EXCLUDED.joined_at);
END;
$$;

COMMENT ON FUNCTION public.sync_super_admin_workspace_memberships()
IS 'Garante que o super admin seja owner ativo em todos os workspaces.';

CREATE OR REPLACE FUNCTION public.attach_super_admin_to_new_workspace()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_super_admin_id uuid;
BEGIN
  SELECT id
  INTO v_super_admin_id
  FROM public.profiles
  WHERE lower(email) = 'super@xp.com'
  LIMIT 1;

  IF v_super_admin_id IS NOT NULL THEN
    INSERT INTO public.workspace_members AS wm (
      workspace_id,
      user_id,
      role,
      is_active,
      invited_by,
      joined_at
    )
    VALUES (
      NEW.id,
      v_super_admin_id,
      'owner',
      true,
      v_super_admin_id,
      NOW()
    )
    ON CONFLICT (workspace_id, user_id) DO UPDATE
    SET
      role = 'owner',
      is_active = true,
      invited_by = EXCLUDED.invited_by,
      joined_at = COALESCE(wm.joined_at, EXCLUDED.joined_at);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_workspace_created_attach_super_admin ON public.workspaces;

CREATE TRIGGER on_workspace_created_attach_super_admin
  AFTER INSERT ON public.workspaces
  FOR EACH ROW
  EXECUTE FUNCTION public.attach_super_admin_to_new_workspace();

DO $$
DECLARE
  v_table record;
BEGIN
  FOR v_table IN
    SELECT n.nspname AS schema_name, c.relname AS table_name
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r'
      AND c.relrowsecurity = true
      AND n.nspname = 'public'
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      'super_admin_full_access',
      v_table.schema_name,
      v_table.table_name
    );

    EXECUTE format(
      'CREATE POLICY %I ON %I.%I FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin())',
      'super_admin_full_access',
      v_table.schema_name,
      v_table.table_name
    );
  END LOOP;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage'
      AND c.relname = 'objects'
  ) THEN
    EXECUTE 'DROP POLICY IF EXISTS "super_admin_full_access" ON storage.objects';
    EXECUTE 'CREATE POLICY "super_admin_full_access" ON storage.objects FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin())';
  END IF;
END;
$$;

ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "modules: aluno acessa com plano" ON public.modules;
DROP POLICY IF EXISTS "modules: equipe interna ve tudo" ON public.modules;
DROP POLICY IF EXISTS "modules: equipe interna gerencia" ON public.modules;

CREATE POLICY "modules: aluno acessa com plano"
  ON public.modules FOR SELECT
  USING (
    is_published = true
    AND public.user_can_access_module(id)
  );

CREATE POLICY "modules: equipe interna gerencia"
  ON public.modules FOR ALL
  USING (public.is_internal_team())
  WITH CHECK (public.is_internal_team());

DROP POLICY IF EXISTS "lessons: aluno acessa aulas publicadas" ON public.lessons;
DROP POLICY IF EXISTS "lessons: equipe interna gerencia" ON public.lessons;

CREATE POLICY "lessons: aluno acessa aulas publicadas"
  ON public.lessons FOR SELECT
  USING (
    is_published = true
    AND EXISTS (
      SELECT 1
      FROM public.modules m
      WHERE m.id = lessons.module_id
        AND public.user_can_access_module(m.id)
    )
  );

CREATE POLICY "lessons: equipe interna gerencia"
  ON public.lessons FOR ALL
  USING (public.is_internal_team())
  WITH CHECK (public.is_internal_team());

DROP POLICY IF EXISTS "materials: aluno acessa materiais do modulo" ON public.materials;
DROP POLICY IF EXISTS "materials: equipe interna gerencia" ON public.materials;

CREATE POLICY "materials: aluno acessa materiais do modulo"
  ON public.materials FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.lessons l
      JOIN public.modules m ON m.id = l.module_id
      WHERE l.id = materials.lesson_id
        AND l.is_published = true
        AND public.user_can_access_module(m.id)
    )
    OR EXISTS (
      SELECT 1
      FROM public.modules m
      WHERE m.id = materials.module_id
        AND m.is_published = true
        AND public.user_can_access_module(m.id)
    )
  );

CREATE POLICY "materials: equipe interna gerencia"
  ON public.materials FOR ALL
  USING (public.is_internal_team())
  WITH CHECK (public.is_internal_team());

DROP POLICY IF EXISTS "lesson_progress: usuario gerencia o proprio" ON public.lesson_progress;
DROP POLICY IF EXISTS "lesson_progress: equipe interna gerencia" ON public.lesson_progress;

CREATE POLICY "lesson_progress: usuario gerencia o proprio"
  ON public.lesson_progress FOR ALL
  USING (
    auth.uid() = user_id
    OR public.is_internal_team()
  )
  WITH CHECK (
    public.is_internal_team()
    OR (
      auth.uid() = user_id
      AND EXISTS (
        SELECT 1
        FROM public.lessons l
        JOIN public.modules m ON m.id = l.module_id
        WHERE l.id = lesson_progress.lesson_id
          AND l.is_published = true
          AND public.user_can_access_module(m.id)
      )
    )
  );

UPDATE public.modules
SET
  content_type = 'masterclass',
  category = 'masterclass',
  min_plan = 'free'
WHERE content_type = 'masterclass'
   OR category = 'masterclass';

UPDATE public.modules
SET
  content_type = 'course',
  category = 'free_class',
  min_plan = 'free'
WHERE category = 'free_class';

UPDATE public.modules
SET
  content_type = 'course',
  category = 'mentoria'
WHERE content_type = 'course'
  AND (category IS NULL OR category NOT IN ('mentoria', 'free_class'));

ALTER TABLE public.modules
  DROP CONSTRAINT IF EXISTS modules_academy_surface_consistency;

ALTER TABLE public.modules
  ADD CONSTRAINT modules_academy_surface_consistency
  CHECK (
    content_type = 'webinar'
    OR (category = 'masterclass' AND content_type = 'masterclass' AND min_plan = 'free')
    OR (category = 'free_class' AND content_type = 'course' AND min_plan = 'free')
    OR (category = 'mentoria' AND content_type = 'course')
  );

DO $$
DECLARE
  v_table record;
BEGIN
  FOR v_table IN
    SELECT n.nspname AS schema_name, c.relname AS table_name
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r'
      AND c.relrowsecurity = true
      AND n.nspname = 'public'
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      'super_admin_full_access',
      v_table.schema_name,
      v_table.table_name
    );

    EXECUTE format(
      'CREATE POLICY %I ON %I.%I FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin())',
      'super_admin_full_access',
      v_table.schema_name,
      v_table.table_name
    );
  END LOOP;
END;
$$;

SELECT public.sync_super_admin_workspace_memberships();
