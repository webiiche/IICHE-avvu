-- Christmas gift messages: a member sends a short message to one member or to everyone from the gift box.
-- The receiver is never told who sent it. Only admins can read the sender.
-- Apply BEFORE the portal deploy that uses it. Safe to run again. Deletes nothing. Needs 343 and 346.

CREATE TABLE IF NOT EXISTS public.christmas_gifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  recipient_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  to_everyone boolean NOT NULL DEFAULT false,
  message text NOT NULL CHECK (length(btrim(message)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (to_everyone = (recipient_id IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_christmas_gifts_recipient ON public.christmas_gifts(recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_christmas_gifts_sender ON public.christmas_gifts(sender_id, created_at DESC);

-- When each member last opened the gift box, for the green dot.
CREATE TABLE IF NOT EXISTS public.christmas_gift_opened (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  opened_at timestamptz NOT NULL DEFAULT now()
);

-- Members never touch these tables directly, only through the functions below, which leave the sender out.
ALTER TABLE public.christmas_gifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.christmas_gift_opened ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.christmas_gifts, public.christmas_gift_opened FROM anon, authenticated;
GRANT SELECT, DELETE ON public.christmas_gifts TO authenticated;
DROP POLICY IF EXISTS christmas_gifts_admin_read ON public.christmas_gifts;
CREATE POLICY christmas_gifts_admin_read ON public.christmas_gifts FOR SELECT TO authenticated
  USING ((SELECT public.can_edit_member_public_profiles()));
DROP POLICY IF EXISTS christmas_gifts_admin_delete ON public.christmas_gifts;
CREATE POLICY christmas_gifts_admin_delete ON public.christmas_gifts FOR DELETE TO authenticated
  USING ((SELECT public.can_edit_member_public_profiles()));

-- An approved portal member. Not the demo, and not hiring-only logins.
CREATE OR REPLACE FUNCTION public.christmas_gift_member(p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = p_user AND approved IS TRUE AND is_active IS NOT FALSE AND hiring_portal_only IS NOT TRUE
      AND lower(COALESCE(email, '')) <> 'demo@iiche-avvu.local'
  );
$$;
REVOKE ALL ON FUNCTION public.christmas_gift_member(uuid) FROM PUBLIC, anon, authenticated;

-- Names for "Send to". The username is added only when two members have the same name.
CREATE OR REPLACE FUNCTION public.get_christmas_gift_people()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'username', CASE WHEN x.same > 1 THEN x.username END) ORDER BY lower(x.name), x.id), '[]'::jsonb)
  FROM (
    SELECT p.id, btrim(p.name) AS name, p.username, count(*) OVER (PARTITION BY lower(btrim(p.name))) AS same
    FROM profiles p
    WHERE public.christmas_gift_member(auth.uid()) AND public.christmas_gift_member(p.id) AND btrim(COALESCE(p.name, '')) <> ''
  ) x
  WHERE x.id <> auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.send_christmas_gift(p_to uuid, p_message text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_message text := btrim(COALESCE(p_message, ''));
BEGIN
  IF NOT christmas_gift_member(v_me) THEN RAISE EXCEPTION 'Only portal members can send gifts.'; END IF;
  IF length(v_message) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Write a message of up to 500 letters.'; END IF;
  IF p_to IS NOT NULL AND (p_to = v_me OR NOT christmas_gift_member(p_to)) THEN RAISE EXCEPTION 'Pick another member.'; END IF;
  -- One at a time per member, so the limits below cannot be passed by sending many at once.
  PERFORM pg_advisory_xact_lock(hashtextextended('christmas_gift:' || v_me::text, 0));
  IF (SELECT count(*) FROM christmas_gifts WHERE sender_id = v_me AND created_at > now() - interval '1 hour') >= 40
     OR (p_to IS NULL AND (SELECT count(*) FROM christmas_gifts WHERE sender_id = v_me AND to_everyone AND created_at > now() - interval '1 hour') >= 5) THEN
    RAISE EXCEPTION 'You have sent many gifts. Please try again in an hour.';
  END IF;
  INSERT INTO christmas_gifts (sender_id, recipient_id, to_everyone, message) VALUES (v_me, p_to, p_to IS NULL, v_message);
END;
$$;

-- My gift box. Never returns the sender.
CREATE OR REPLACE FUNCTION public.get_my_christmas_gifts()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', g.id, 'message', g.message, 'to_everyone', g.to_everyone, 'created_at', g.created_at, 'is_new', g.is_new) ORDER BY g.created_at DESC), '[]'::jsonb)
  FROM (
    SELECT c.id, c.message, c.to_everyone, c.created_at,
           c.sender_id IS DISTINCT FROM auth.uid()
             AND c.created_at > COALESCE((SELECT o.opened_at FROM christmas_gift_opened o WHERE o.user_id = auth.uid()), '-infinity') AS is_new
    FROM christmas_gifts c
    WHERE christmas_gift_member(auth.uid()) AND (c.recipient_id = auth.uid() OR c.to_everyone)
    ORDER BY c.created_at DESC LIMIT 200
  ) g;
$$;

-- Turns the green dot off for everything up to the newest gift that was on the screen.
CREATE OR REPLACE FUNCTION public.open_christmas_gifts(p_until timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF p_until IS NULL OR NOT christmas_gift_member(auth.uid()) THEN RETURN; END IF;
  INSERT INTO christmas_gift_opened (user_id, opened_at) VALUES (auth.uid(), LEAST(p_until, now()))
  ON CONFLICT (user_id) DO UPDATE SET opened_at = GREATEST(christmas_gift_opened.opened_at, EXCLUDED.opened_at);
END;
$$;

REVOKE ALL ON FUNCTION public.get_christmas_gift_people() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.send_christmas_gift(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_christmas_gifts() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.open_christmas_gifts(timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_christmas_gift_people() TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_christmas_gift(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_christmas_gifts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.open_christmas_gifts(timestamptz) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- Report only: every row should say "on".
SELECT 'gifts: sending and receiving' AS item,
       CASE WHEN has_function_privilege('authenticated', 'public.send_christmas_gift(uuid,text)', 'EXECUTE')
             AND has_function_privilege('authenticated', 'public.get_my_christmas_gifts()', 'EXECUTE')
             AND NOT has_function_privilege('anon', 'public.get_my_christmas_gifts()', 'EXECUTE') THEN 'on' ELSE 'CHECK' END AS result
UNION ALL
SELECT 'gifts: only admins can see who sent them',
       CASE WHEN (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.christmas_gifts'::regclass)
             AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'christmas_gifts'
                             AND permissive = 'PERMISSIVE' AND COALESCE(qual, '') NOT LIKE '%can_edit_member_public_profiles%')
             AND NOT has_table_privilege('anon', 'public.christmas_gifts', 'SELECT') THEN 'on' ELSE 'CHECK' END;
