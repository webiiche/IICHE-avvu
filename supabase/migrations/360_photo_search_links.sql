-- Find my photos: links that let guests without a login search the photos of one event with a selfie.
-- This only keeps the links and a count of searches. The photos and the face data stay in Google Drive.
-- Until this is applied, members can still search; only the guest links do not work.
-- Safe to run again. Deletes nothing. Needs 356.

CREATE TABLE IF NOT EXISTS public.photo_search_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z2-9]{8}$'),
  folder text NOT NULL CHECK (length(btrim(folder)) BETWEEN 1 AND 500),
  ends_on date NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_by uuid DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT photo_search_links_end CHECK (ends_on <= (created_at AT TIME ZONE 'Asia/Kolkata')::date + 90)
);
CREATE INDEX IF NOT EXISTS idx_photo_search_links_created_by ON public.photo_search_links(created_by);

ALTER TABLE public.photo_search_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.photo_search_links FROM anon, authenticated;
GRANT SELECT ON public.photo_search_links TO authenticated;
-- Who made a link and when is always set by the database.
GRANT INSERT (code, folder, ends_on) ON public.photo_search_links TO authenticated;
GRANT UPDATE (active) ON public.photo_search_links TO authenticated;

DROP POLICY IF EXISTS photo_search_links_manage ON public.photo_search_links;
CREATE POLICY photo_search_links_manage ON public.photo_search_links FOR ALL TO authenticated
  USING ((SELECT public.can_manage_homepage_slides()))
  WITH CHECK ((SELECT public.can_manage_homepage_slides()));

-- Guest searches of the last day, only to limit how many one person can make. No names, faces or addresses: both columns are scrambled.
CREATE TABLE IF NOT EXISTS public.photo_search_uses (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  visitor text NOT NULL,
  network text NOT NULL,
  used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_photo_search_uses_visitor ON public.photo_search_uses(visitor, used_at);
CREATE INDEX IF NOT EXISTS idx_photo_search_uses_network ON public.photo_search_uses(network, used_at);
CREATE INDEX IF NOT EXISTS idx_photo_search_uses_at ON public.photo_search_uses(used_at);
ALTER TABLE public.photo_search_uses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.photo_search_uses FROM anon, authenticated;

-- The event folder of a working link. With a visitor it also counts one search:
-- 10 an hour for one browser, 300 an hour for one network, because a whole hall can share the same Wi-Fi.
CREATE OR REPLACE FUNCTION public.open_photo_search_link(p_code text, p_visitor text DEFAULT NULL, p_network text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  found_folder text;
BEGIN
  SELECT folder INTO found_folder FROM photo_search_links
  WHERE code = p_code AND active AND ends_on >= (now() AT TIME ZONE 'Asia/Kolkata')::date;
  IF found_folder IS NULL THEN RETURN jsonb_build_object('status', 'closed'); END IF;
  IF p_visitor IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('photo-search-' || p_network));
    DELETE FROM photo_search_uses WHERE used_at < now() - interval '1 day';
    IF (SELECT count(*) FROM photo_search_uses WHERE visitor = p_visitor AND used_at > now() - interval '1 hour') >= 10
      OR (SELECT count(*) FROM photo_search_uses WHERE network = p_network AND used_at > now() - interval '1 hour') >= 300 THEN
      RETURN jsonb_build_object('status', 'busy');
    END IF;
    INSERT INTO photo_search_uses (visitor, network) VALUES (p_visitor, p_network);
  END IF;
  RETURN jsonb_build_object('status', 'open', 'folder', found_folder);
END;
$$;
REVOKE ALL ON FUNCTION public.open_photo_search_link(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_photo_search_link(text, text, text) TO service_role;

NOTIFY pgrst, 'reload schema';

-- Report only: should say "on".
SELECT 'photo search links' AS item,
       CASE WHEN (SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN ('public.photo_search_links'::regclass, 'public.photo_search_uses'::regclass))
             AND NOT has_table_privilege('anon', 'public.photo_search_links', 'SELECT')
             AND NOT has_function_privilege('authenticated', 'public.open_photo_search_link(text, text, text)', 'EXECUTE') THEN 'on' ELSE 'CHECK' END AS result;
