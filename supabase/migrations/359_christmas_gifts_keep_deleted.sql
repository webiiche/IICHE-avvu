-- Christmas gift messages: deleting one only hides it from the receiver. Admins still see it, with who deleted it and when.
-- Apply BEFORE the portal deploy that uses it. Safe to run again. Deletes nothing. Needs 349.
-- Messages deleted before this was run are not brought back.

ALTER TABLE public.christmas_gifts
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Nobody can remove a message for good from the portal any more.
DROP POLICY IF EXISTS christmas_gifts_admin_delete ON public.christmas_gifts;
REVOKE DELETE ON public.christmas_gifts FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.delete_christmas_gift(p_id uuid)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_at timestamptz;
BEGIN
  IF NOT can_edit_member_public_profiles() THEN RAISE EXCEPTION 'Only admins can delete gift messages.'; END IF;
  -- The first delete is the one that is kept.
  UPDATE christmas_gifts SET deleted_at = now(), deleted_by = auth.uid() WHERE id = p_id AND deleted_at IS NULL;
  SELECT deleted_at INTO v_at FROM christmas_gifts WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'This message was not found.'; END IF;
  RETURN v_at;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_christmas_gift(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_christmas_gift(uuid) TO authenticated;

-- My gift box, without deleted messages. Never returns the sender.
CREATE OR REPLACE FUNCTION public.get_my_christmas_gifts()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', g.id, 'message', g.message, 'to_everyone', g.to_everyone, 'created_at', g.created_at, 'is_new', g.is_new) ORDER BY g.created_at DESC), '[]'::jsonb)
  FROM (
    SELECT c.id, c.message, c.to_everyone, c.created_at,
           c.sender_id IS DISTINCT FROM auth.uid()
             AND c.created_at > COALESCE((SELECT o.opened_at FROM christmas_gift_opened o WHERE o.user_id = auth.uid()), '-infinity') AS is_new
    FROM christmas_gifts c
    WHERE christmas_gift_member(auth.uid()) AND (c.recipient_id = auth.uid() OR c.to_everyone) AND c.deleted_at IS NULL
    ORDER BY c.created_at DESC LIMIT 200
  ) g;
$$;

NOTIFY pgrst, 'reload schema';

-- Report only: every row should say "on".
SELECT 'gifts: deleted messages are kept for admins' AS item,
       CASE WHEN has_function_privilege('authenticated', 'public.delete_christmas_gift(uuid)', 'EXECUTE')
             AND NOT has_table_privilege('authenticated', 'public.christmas_gifts', 'DELETE') THEN 'on' ELSE 'CHECK' END AS result
UNION ALL
SELECT 'gifts: deleted messages are hidden from the receiver',
       CASE WHEN pg_get_functiondef('public.get_my_christmas_gifts()'::regprocedure) LIKE '%deleted_at IS NULL%' THEN 'on' ELSE 'CHECK' END;
