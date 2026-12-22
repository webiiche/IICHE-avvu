-- The Social and Environmental Committee is retired.
-- Elections are run by the Public Relations and Human Resources Wing.
-- Kickoff is run by the executives and associates of the Event and Logistics Wing.
-- Admins and faculty keep access to both. Only active wings count.

CREATE OR REPLACE FUNCTION public.is_ec_election_manager(p_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = p_uid
      AND (
        p.is_admin IS TRUE
        OR p.is_faculty IS TRUE
        OR p.role::text IN ('admin', 'faculty_advisor', 'super_admin')
      )
  )
  OR EXISTS (
    SELECT 1
    FROM committee_members cm
    JOIN committees c ON c.id = cm.committee_id
    WHERE cm.user_id = p_uid
      AND c.active IS TRUE
      AND lower(c.name) LIKE '%public relations%'
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_kickoff(p_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = p_uid
      AND (
        p.is_admin IS TRUE
        OR p.is_faculty IS TRUE
        OR p.role::text IN ('super_admin', 'secretary')
      )
  )
  OR EXISTS (
    SELECT 1
    FROM public.committee_members cm
    JOIN public.committees c ON c.id = cm.committee_id
    WHERE cm.user_id = p_uid
      AND c.active IS TRUE
      AND lower(c.name) LIKE '%event%'
      AND lower(c.name) LIKE '%logistics%'
      AND cm.position IN ('head', 'co_head')
  );
$$;
