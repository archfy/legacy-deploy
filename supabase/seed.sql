-- Local-only seed helpers for preview.
-- The rich app seed runs from scripts/local-preview.mjs after Supabase starts.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'storage'
      AND table_name = 'buckets'
  ) THEN
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('materials', 'materials', false)
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'storage'
      AND table_name = 'objects'
  ) THEN
    EXECUTE 'DROP POLICY IF EXISTS "local materials read" ON storage.objects';
    EXECUTE 'DROP POLICY IF EXISTS "local materials insert" ON storage.objects';
    EXECUTE 'DROP POLICY IF EXISTS "local materials update" ON storage.objects';
    EXECUTE 'DROP POLICY IF EXISTS "local materials delete" ON storage.objects';

    EXECUTE $sql$
      CREATE POLICY "local materials read"
      ON storage.objects
      FOR SELECT
      USING (bucket_id = 'materials')
    $sql$;

    EXECUTE $sql$
      CREATE POLICY "local materials insert"
      ON storage.objects
      FOR INSERT
      TO authenticated
      WITH CHECK (bucket_id = 'materials')
    $sql$;

    EXECUTE $sql$
      CREATE POLICY "local materials update"
      ON storage.objects
      FOR UPDATE
      TO authenticated
      USING (bucket_id = 'materials')
      WITH CHECK (bucket_id = 'materials')
    $sql$;

    EXECUTE $sql$
      CREATE POLICY "local materials delete"
      ON storage.objects
      FOR DELETE
      TO authenticated
      USING (bucket_id = 'materials')
    $sql$;
  END IF;
END $$;
