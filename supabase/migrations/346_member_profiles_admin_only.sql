-- Only admins can edit other members' profile details, photos and dates of birth.
-- Members still edit their own. Changes no member data. Apply after 336 and 344.

-- Graphics loses its access here. This check guards the profile update rule from 262,
-- its photo upload rules, and setting other members' dates of birth (344).
CREATE OR REPLACE FUNCTION public.can_edit_member_public_profiles()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  -- Same people as isPortalAdmin in the app.
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND (is_admin = true OR role::text IN ('super_admin', 'secretary'))
  );
$$;

-- Faculty may update other members' rows for user management, so limit them to those fields.
-- Role and approval fields are still checked by guard_member_profile_privileged_columns (336).
-- Must stay SECURITY INVOKER: current_user is what separates API callers from trusted code.
CREATE OR REPLACE FUNCTION public.guard_member_profile_details()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_management text[] := ARRAY[
    'approved', 'role', 'executive_role', 'is_faculty', 'is_admin', 'admin_from_office',
    'is_active', 'society', 'email', 'hiring_portal_only', 'must_change_password', 'updated_at'
  ];
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') OR OLD.id = auth.uid() THEN
    RETURN NEW;
  END IF;

  IF (to_jsonb(NEW) - v_management) IS DISTINCT FROM (to_jsonb(OLD) - v_management)
     AND NOT public.can_edit_member_public_profiles() THEN
    RAISE EXCEPTION 'Only admins can edit other members'' profiles';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_member_profile_details ON public.profiles;
CREATE TRIGGER guard_member_profile_details
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_member_profile_details();

-- Report only: the live rules for changing profiles, dates of birth and photo files.
SELECT p.schemaname || '.' || p.tablename AS item, p.policyname::text AS name,
       concat_ws(' ', p.permissive, p.cmd, p.roles::text, 'USING', p.qual, 'CHECK', p.with_check) AS detail
FROM pg_policies p
WHERE p.cmd <> 'SELECT'
  AND ((p.schemaname = 'public' AND p.tablename IN ('profiles', 'member_birth_dates'))
    OR (p.schemaname = 'storage' AND p.tablename = 'objects'
        AND (concat(p.qual, p.with_check) ~ 'avatars|profile-photos' OR concat(p.qual, p.with_check) !~ 'bucket_id')))
UNION ALL
SELECT 'trigger on profiles', t.tgname::text, CASE WHEN t.tgenabled = 'D' THEN 'OFF' ELSE 'on' END
FROM pg_trigger t
WHERE t.tgrelid = 'public.profiles'::regclass AND NOT t.tgisinternal
ORDER BY 1, 2;
