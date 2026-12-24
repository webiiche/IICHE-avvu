-- Date of birth for every member.
-- Kept out of profiles because that table can be read without logging in.
-- Apply after 262 and before deploying the profile pages that use it.

CREATE TABLE IF NOT EXISTS public.member_birth_dates (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  date_of_birth date NOT NULL
    CHECK (date_of_birth >= DATE '1900-01-01' AND date_of_birth <= CURRENT_DATE)
);

-- Approved members only: not logged-out visitors, hiring applicants or the public demo login.
CREATE OR REPLACE FUNCTION public.can_view_member_birth_dates()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT lower(COALESCE(auth.jwt() ->> 'email', '')) <> 'demo@iiche-avvu.local'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (p.approved IS TRUE OR p.role::text = 'super_admin')
        AND p.hiring_portal_only IS NOT TRUE
    );
$$;
REVOKE ALL ON FUNCTION public.can_view_member_birth_dates() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_member_birth_dates() TO authenticated;

ALTER TABLE public.member_birth_dates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.member_birth_dates FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.member_birth_dates TO authenticated;
GRANT ALL ON public.member_birth_dates TO service_role;

DROP POLICY IF EXISTS "Members can view birth dates" ON public.member_birth_dates;
CREATE POLICY "Members can view birth dates" ON public.member_birth_dates
  FOR SELECT TO authenticated
  USING ((SELECT public.can_view_member_birth_dates()));

-- Members set their own. Admins and Graphics, who already edit member profiles, can set anyone's.
DROP POLICY IF EXISTS "Members and profile editors can set birth dates" ON public.member_birth_dates;
CREATE POLICY "Members and profile editors can set birth dates" ON public.member_birth_dates
  FOR ALL TO authenticated
  USING (
    (SELECT public.can_view_member_birth_dates())
    AND (user_id = auth.uid() OR (SELECT public.can_edit_member_public_profiles()))
  )
  WITH CHECK (
    (SELECT public.can_view_member_birth_dates())
    AND (user_id = auth.uid() OR (SELECT public.can_edit_member_public_profiles()))
  );
