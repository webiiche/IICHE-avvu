-- Members can replace or delete only the files they uploaded. Admins can do it for any file.
-- 067 let every logged-in account change every file, and some buckets have loose rules of their own.
-- These rules are RESTRICTIVE, so they apply on top of all of those. Uploading new files is unchanged.
-- Changes no files. Apply after 346, which makes can_edit_member_public_profiles() admins only.

DROP POLICY IF EXISTS files_update_own_or_admin ON storage.objects;
CREATE POLICY files_update_own_or_admin ON storage.objects
  AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (
    COALESCE(owner_id, owner::text) = auth.uid()::text
    OR (SELECT public.can_edit_member_public_profiles())
  );

DROP POLICY IF EXISTS files_delete_own_or_admin ON storage.objects;
CREATE POLICY files_delete_own_or_admin ON storage.objects
  AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (
    COALESCE(owner_id, owner::text) = auth.uid()::text
    OR (SELECT public.can_edit_member_public_profiles())
  );

-- Report only: shows whether the rules are live. Lists no member or file details.
SELECT 'files: only the uploader or an admin can replace' AS item,
       CASE WHEN EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
         AND policyname = 'files_update_own_or_admin' AND permissive = 'RESTRICTIVE') THEN 'on' ELSE 'MISSING' END AS result
UNION ALL
SELECT 'files: only the uploader or an admin can delete',
       CASE WHEN EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
         AND policyname = 'files_delete_own_or_admin' AND permissive = 'RESTRICTIVE') THEN 'on' ELSE 'MISSING' END
UNION ALL
SELECT 'files: admin check is admins only (346)',
       CASE WHEN pg_get_functiondef('public.can_edit_member_public_profiles()'::regprocedure) ILIKE '%graphics%'
         THEN 'OLD VERSION - run 346' ELSE 'on' END
UNION ALL
SELECT 'files with no recorded uploader (only admins can change them)', count(*)::text
FROM storage.objects WHERE COALESCE(owner_id, owner::text) IS NULL
UNION ALL
-- The 336 version also runs on INSERT (tgtype bit 4) and checks hiring_portal_only.
SELECT 'new logins cannot make themselves admin (336)',
       CASE WHEN EXISTS (
         SELECT 1 FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
         WHERE t.tgrelid = 'public.profiles'::regclass
           AND t.tgname = 'guard_member_profile_privileged_columns'
           AND t.tgenabled <> 'D' AND (t.tgtype & 4) > 0 AND p.prosrc LIKE '%hiring_portal_only%'
       ) THEN 'on' ELSE 'OLD VERSION - run 336' END;
