-- Row level security was switched off on five tables, so their policies did nothing and
-- anyone holding the public API key, even logged out, could read, change or delete rows.
-- Example: adding yourself as head of Web Development also made you a portal admin.
-- Apply after 336, which guards the role columns on profiles.

-- Admins and faculty assign wings. Office bearers do not, because a Web Development
-- head automatically becomes an admin.
CREATE OR REPLACE FUNCTION public.can_manage_memberships()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND (p.is_admin IS TRUE OR p.is_faculty IS TRUE OR p.role::text IN ('admin', 'faculty_advisor', 'super_admin', 'secretary'))
  );
$$;
REVOKE ALL ON FUNCTION public.can_manage_memberships() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_manage_memberships() TO anon, authenticated;

-- profiles: reading and editing your own row are already covered by existing policies.
-- This policy let anyone insert a profile for any account. The service role needs no policy.
DROP POLICY IF EXISTS "Service role can insert profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins and faculty can update profiles" ON public.profiles;
CREATE POLICY "Admins and faculty can update profiles" ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.can_manage_memberships())
  WITH CHECK (public.can_manage_memberships());

DROP POLICY IF EXISTS "Admins and faculty can manage wing members" ON public.committee_members;
CREATE POLICY "Admins and faculty can manage wing members" ON public.committee_members
  FOR ALL TO authenticated
  USING (public.can_manage_memberships())
  WITH CHECK (public.can_manage_memberships());

DROP POLICY IF EXISTS "Admins and faculty can manage wings" ON public.committees;
CREATE POLICY "Admins and faculty can manage wings" ON public.committees
  FOR ALL TO authenticated
  USING (public.can_manage_memberships())
  WITH CHECK (public.can_manage_memberships());

-- events: signed-in members keep seeing every status, as they do today. Existing policies
-- already let signed-in members add, edit and delete events.
DROP POLICY IF EXISTS "Signed-in members can view all events" ON public.events;
CREATE POLICY "Signed-in members can view all events" ON public.events
  FOR SELECT TO authenticated
  USING (true);

-- statement_of_accounts: existing policies already limit changes to treasurers, admins and faculty.

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.committees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.committee_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.statement_of_accounts ENABLE ROW LEVEL SECURITY;
