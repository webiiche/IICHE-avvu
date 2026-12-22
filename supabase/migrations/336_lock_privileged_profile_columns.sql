-- Stops members from giving themselves admin, faculty, office or approved access.
--   * INSERT was not guarded, so a new login could create its own profile as super_admin.
--   * hiring_portal_only was not guarded, so an applicant could clear it and enter the portal.
-- The check applies to direct API writes only. Trusted server code (service_role) and
-- SECURITY DEFINER functions such as ec_election_apply_roles and allot_hiring_application
-- do their own permission checks, and the previous guard blocked them by mistake.

-- Must stay SECURITY INVOKER: current_user is what separates API callers from trusted code.
CREATE OR REPLACE FUNCTION public.guard_member_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_changed boolean;
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_changed := COALESCE(NEW.role::text, 'student') NOT IN ('student', 'committee_member')
      OR COALESCE(NEW.is_admin, false)
      OR COALESCE(NEW.is_faculty, false)
      OR NEW.executive_role IS NOT NULL
      OR COALESCE(NEW.approved, false);
  ELSE
    v_changed := NEW.role IS DISTINCT FROM OLD.role
      OR NEW.is_admin IS DISTINCT FROM OLD.is_admin
      OR NEW.is_faculty IS DISTINCT FROM OLD.is_faculty
      OR NEW.executive_role IS DISTINCT FROM OLD.executive_role
      OR COALESCE(NEW.approved, true) IS DISTINCT FROM COALESCE(OLD.approved, true)
      OR NEW.hiring_portal_only IS DISTINCT FROM OLD.hiring_portal_only;
  END IF;

  IF v_changed AND NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND (p.is_admin = true OR p.role::text IN ('super_admin', 'secretary'))
  ) THEN
    RAISE EXCEPTION 'Only admins can change roles or account flags';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_member_profile_privileged_columns ON public.profiles;
CREATE TRIGGER guard_member_profile_privileged_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_member_profile_privileged_columns();

-- The demo login's password is public, so the account must not hold any privileges.
UPDATE public.profiles
SET is_admin = false,
    is_faculty = false,
    executive_role = NULL,
    role = 'student'
WHERE lower(email) = 'demo@iiche-avvu.local';
