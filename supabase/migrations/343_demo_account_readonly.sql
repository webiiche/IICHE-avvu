-- Demo account ("Try portal (demo)") must be read-only at the database level,
-- not only in app code. The demo login is public: /api/demo/login hands the
-- demo credentials to any caller, and a caller can skip the Next.js app
-- entirely and talk to PostgREST/Storage directly with the demo JWT.
-- App-side layers (demo fetch wrapper, middleware, route guards) stop the
-- normal UI and /api paths; this migration closes the direct-API path.
--
-- How: RESTRICTIVE policies are ANDed with the existing permissive ones, so
-- these deny demo writes on every RLS-enabled public table without changing
-- what normal members can do. Reads are untouched (RLS member-read policies
-- still apply; the app additionally empties non-allowlisted reads for demo).
-- The service role (used by trusted server code) bypasses RLS, so server
-- jobs that act for real members are unaffected. The demo account itself is
-- provisioned by the service role, so demo login still works.
--
-- Apply in the Supabase SQL editor (or your migration flow) and verify with:
--   SELECT tablename, policyname, cmd FROM pg_policies
--   WHERE policyname LIKE 'portal_demo_no_writes%';

CREATE OR REPLACE FUNCTION public.portal_is_demo_account()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) = 'demo@iiche-avvu.local';
$$;

REVOKE ALL ON FUNCTION public.portal_is_demo_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_is_demo_account() TO authenticated;

DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relrowsecurity
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS portal_demo_no_writes_insert ON public.%I',
      t.relname
    );
    EXECUTE format(
      'CREATE POLICY portal_demo_no_writes_insert ON public.%I '
      || 'AS RESTRICTIVE FOR INSERT TO authenticated '
      || 'WITH CHECK (public.portal_is_demo_account() = false)',
      t.relname
    );

    EXECUTE format(
      'DROP POLICY IF EXISTS portal_demo_no_writes_update ON public.%I',
      t.relname
    );
    EXECUTE format(
      'CREATE POLICY portal_demo_no_writes_update ON public.%I '
      || 'AS RESTRICTIVE FOR UPDATE TO authenticated '
      || 'USING (public.portal_is_demo_account() = false) '
      || 'WITH CHECK (public.portal_is_demo_account() = false)',
      t.relname
    );

    EXECUTE format(
      'DROP POLICY IF EXISTS portal_demo_no_writes_delete ON public.%I',
      t.relname
    );
    EXECUTE format(
      'CREATE POLICY portal_demo_no_writes_delete ON public.%I '
      || 'AS RESTRICTIVE FOR DELETE TO authenticated '
      || 'USING (public.portal_is_demo_account() = false)',
      t.relname
    );
  END LOOP;
END $$;

-- Storage objects: same write denial for direct Storage API calls with the
-- demo JWT (uploads/updates/deletes), while public reads keep working.
DROP POLICY IF EXISTS portal_demo_no_storage_insert ON storage.objects;
CREATE POLICY portal_demo_no_storage_insert ON storage.objects
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.portal_is_demo_account() = false);

DROP POLICY IF EXISTS portal_demo_no_storage_update ON storage.objects;
CREATE POLICY portal_demo_no_storage_update ON storage.objects
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.portal_is_demo_account() = false)
  WITH CHECK (public.portal_is_demo_account() = false);

DROP POLICY IF EXISTS portal_demo_no_storage_delete ON storage.objects;
CREATE POLICY portal_demo_no_storage_delete ON storage.objects
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.portal_is_demo_account() = false);
