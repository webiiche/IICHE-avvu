-- Event proposals sent back by the office bearers:
--  * review notes are readable only by the proposing wing, the proposer, the sender and office bearers
--    (every signed-in member can read whole event rows, so the note cannot stay on the event);
--  * an office bearer cannot sign the executive step;
--  * a proposal that goes back needs a fresh office bearer approval.

-- One current note per event.
CREATE TABLE IF NOT EXISTS public.event_review_notes (
  event_id uuid PRIMARY KEY REFERENCES public.events(id) ON DELETE CASCADE,
  note text NOT NULL,
  sent_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  sent_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.event_review_notes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.can_see_event_review_note(p_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.executive_role IS NOT NULL)
    OR EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = p_event_id
        AND (
          auth.uid() IN (e.proposed_by, e.created_by)
          OR EXISTS (SELECT 1 FROM public.committee_members cm WHERE cm.committee_id = e.committee_id AND cm.user_id = auth.uid())
        )
    );
$$;
REVOKE ALL ON FUNCTION public.can_see_event_review_note(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_see_event_review_note(uuid) TO authenticated;

-- Read only: notes are written by the trigger below.
REVOKE ALL ON public.event_review_notes FROM anon, authenticated;
GRANT SELECT ON public.event_review_notes TO authenticated;
DROP POLICY IF EXISTS "Proposing wing and office bearers read review notes" ON public.event_review_notes;
CREATE POLICY "Proposing wing and office bearers read review notes" ON public.event_review_notes
  FOR SELECT TO authenticated
  USING (sent_by = auth.uid() OR public.can_see_event_review_note(event_id));

CREATE OR REPLACE FUNCTION public.event_review_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.head_approved_by IS NOT NULL
    AND NEW.head_approved_by IS DISTINCT FROM OLD.head_approved_by
    AND EXISTS (SELECT 1 FROM public.profiles p
                WHERE p.id = NEW.head_approved_by AND p.executive_role IS NOT NULL AND p.is_faculty IS NOT TRUE)
    AND NOT EXISTS (SELECT 1 FROM public.committee_members cm
                    WHERE cm.committee_id = NEW.committee_id AND cm.user_id = NEW.head_approved_by AND cm.position::text = 'head')
  THEN
    RAISE EXCEPTION 'An executive of the wing approves this step. Office bearers approve at their own step.';
  END IF;

  -- The note is saved through events.review_note and kept in the private table.
  IF NEW.review_note IS NOT NULL THEN
    INSERT INTO public.event_review_notes (event_id, note, sent_by, sent_at)
    VALUES (NEW.id, NEW.review_note, COALESCE(NEW.review_sent_by, auth.uid()), now())
    ON CONFLICT (event_id) DO UPDATE SET note = EXCLUDED.note, sent_by = EXCLUDED.sent_by, sent_at = EXCLUDED.sent_at;
    NEW.review_note := NULL;
  ELSIF NEW.review_sent_at IS DISTINCT FROM OLD.review_sent_at THEN
    DELETE FROM public.event_review_notes WHERE event_id = NEW.id;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
    AND NEW.status::text IN ('review_by_cohead', 'pending_head_approval', 'pending_ec_approval')
    AND OLD.status::text NOT IN ('review_by_cohead', 'pending_head_approval', 'pending_second_head_approval', 'rejected_by_head', 'draft')
  THEN
    DELETE FROM public.ec_approvals WHERE event_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.event_review_rules() FROM PUBLIC, anon, authenticated;

-- Move the notes already on events.
INSERT INTO public.event_review_notes (event_id, note, sent_by, sent_at)
SELECT id, review_note, review_sent_by, COALESCE(review_sent_at, now())
FROM public.events WHERE NULLIF(trim(review_note), '') IS NOT NULL
ON CONFLICT (event_id) DO NOTHING;
UPDATE public.events SET review_note = NULL WHERE review_note IS NOT NULL;

DROP TRIGGER IF EXISTS event_review_rules ON public.events;
CREATE TRIGGER event_review_rules
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.event_review_rules();
