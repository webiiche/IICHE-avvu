-- Meeting feedback (only attendees can give it) + policies.
-- Attendees = meeting_attendance row with status 'present'.

CREATE TABLE IF NOT EXISTS public.meeting_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES public.meetings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text,
  created_at timestamptz DEFAULT now(),
  UNIQUE (meeting_id, user_id)
);

ALTER TABLE public.meeting_feedback ENABLE ROW LEVEL SECURITY;

-- Read: your own feedback; admins and the meeting creator see everyone's.
DROP POLICY IF EXISTS "meeting_feedback_select" ON public.meeting_feedback;
CREATE POLICY "meeting_feedback_select"
  ON public.meeting_feedback FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.meetings m
      WHERE m.id = meeting_id AND m.created_by = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (p.is_admin = TRUE OR p.role IN ('super_admin', 'secretary'))
    )
  );

-- Write: only your own feedback, and only if you attended (marked present).
DROP POLICY IF EXISTS "meeting_feedback_insert" ON public.meeting_feedback;
CREATE POLICY "meeting_feedback_insert"
  ON public.meeting_feedback FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.meeting_attendance a
      WHERE a.meeting_id = meeting_id
        AND a.user_id = auth.uid()
        AND a.status = 'present'
    )
  );

DROP POLICY IF EXISTS "meeting_feedback_update" ON public.meeting_feedback;
CREATE POLICY "meeting_feedback_update"
  ON public.meeting_feedback FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "meeting_feedback_delete" ON public.meeting_feedback;
CREATE POLICY "meeting_feedback_delete"
  ON public.meeting_feedback FOR DELETE
  USING (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS idx_meeting_feedback_meeting
  ON public.meeting_feedback (meeting_id);
