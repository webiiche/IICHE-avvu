-- Hiring data is for office bearers, HOD, faculty and admins only.
-- Until now every approved member could read and change applications through the API
-- unless an admin had listed specific people.
-- Applicants still see their own application. Changes no application data.

-- Every rule on hiring_applications and hiring_questions, and the allot and remove
-- functions, go through this check. Apply after 297.
CREATE OR REPLACE FUNCTION public.can_access_hiring(p_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = p_uid
      AND COALESCE(p.hiring_portal_only, false) = false
      AND (
        p.approved IS TRUE
        OR p.role::text IN ('super_admin', 'admin', 'secretary')
      )
      -- Same people as isPortalLeader in the app and can_post_chapter_notice.
      AND (
        p.is_admin IS TRUE
        OR p.is_faculty IS TRUE
        OR p.executive_role IS NOT NULL
        OR p.role::text IN ('super_admin', 'admin', 'secretary', 'faculty_advisor', 'hod')
      )
      -- An admin can still narrow hiring to selected people from those groups.
      AND (
        public.can_admin_hiring(p.id)
        OR NOT EXISTS (SELECT 1 FROM public.hiring_editors)
        OR EXISTS (SELECT 1 FROM public.hiring_editors e WHERE e.user_id = p.id)
      )
  );
$$;

-- Unused by the app since 290, but it still let any wing head or co-head accept applicants.
DO $$
BEGIN
  IF to_regprocedure('public.accept_hiring_application(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.accept_hiring_application(uuid, uuid) FROM PUBLIC, anon, authenticated;
  END IF;
END
$$;

-- Report only: the live read rules, and whether the selected list has people outside the four groups.
SELECT c.relname::text AS item,
       COALESCE(p.policyname::text, 'no policies') AS name,
       concat_ws(' ', CASE WHEN c.relrowsecurity THEN '' ELSE '[RLS OFF]' END, p.permissive, p.cmd, p.roles::text, p.qual) AS detail
FROM pg_class c
LEFT JOIN pg_policies p
  ON p.schemaname = 'public' AND p.tablename = c.relname AND p.cmd IN ('SELECT', 'ALL')
WHERE c.oid IN (
  to_regclass('public.hiring_applications'),
  to_regclass('public.hiring_questions'),
  to_regclass('public.form_responses')
)
UNION ALL
SELECT 'selected people', 'total', count(*)::text FROM public.hiring_editors
UNION ALL
SELECT 'selected people', 'without hiring access now', count(*)::text
FROM public.hiring_editors e WHERE NOT public.can_access_hiring(e.user_id)
ORDER BY 1, 2;
