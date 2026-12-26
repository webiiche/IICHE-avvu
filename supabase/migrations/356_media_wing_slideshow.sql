-- Homepage slideshow: the Multimedia wing can add, hide, move and delete the photos, like the admins.
-- It also closes a gap: until now any signed-in member could add a photo that was already marked approved,
-- which would show on the public website at once.
-- Safe to run again. Deletes no photos.

CREATE OR REPLACE FUNCTION public.can_manage_homepage_slides()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.approved IS TRUE AND p.is_active IS NOT FALSE AND p.hiring_portal_only IS NOT TRUE
      AND lower(COALESCE(p.email, '')) <> 'demo@iiche-avvu.local'
      AND (
        p.is_admin IS TRUE
        OR p.role IN ('super_admin', 'secretary')
        OR EXISTS (
          SELECT 1 FROM committee_members cm JOIN committees c ON c.id = cm.committee_id
          WHERE cm.user_id = p.id AND c.active AND c.name ILIKE 'multimedia%'
        )
      )
  );
$$;
REVOKE ALL ON FUNCTION public.can_manage_homepage_slides() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_homepage_slides() TO authenticated;

DROP POLICY IF EXISTS "Authenticated users can upload slides" ON public.homepage_slideshow;
DROP POLICY IF EXISTS "Slide managers can manage slides" ON public.homepage_slideshow;
CREATE POLICY "Slide managers can manage slides" ON public.homepage_slideshow
  FOR ALL TO authenticated
  USING (public.can_manage_homepage_slides())
  WITH CHECK (public.can_manage_homepage_slides());

NOTIFY pgrst, 'reload schema';

-- Report only: should say "on".
SELECT 'slideshow: admins and the Multimedia wing only' AS item,
       CASE WHEN EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'homepage_slideshow' AND policyname = 'Slide managers can manage slides')
             AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'homepage_slideshow' AND policyname = 'Authenticated users can upload slides')
             AND EXISTS (SELECT 1 FROM committees WHERE active AND name ILIKE 'multimedia%') THEN 'on' ELSE 'CHECK' END AS result;
