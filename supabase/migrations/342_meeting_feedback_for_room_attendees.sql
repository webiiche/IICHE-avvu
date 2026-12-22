-- Needs 338_meeting_feedback.sql.
-- 1. Anyone who joined the portal room can give feedback, not only people a manager marked present.
-- 2. The old insert check compared meeting_attendance.meeting_id with itself, so attending any one
--    meeting allowed feedback on every meeting.
-- 3. Office bearers and faculty can read feedback, matching who manages meetings in the portal.

CREATE OR REPLACE FUNCTION public.attended_meeting(p_meeting_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.meeting_attendance a
    WHERE a.meeting_id = p_meeting_id
      AND a.user_id = auth.uid()
      AND a.status = 'present'
  ) OR EXISTS (
    SELECT 1 FROM public.meeting_participants mp
    WHERE mp.meeting_id = p_meeting_id
      AND mp.user_id = auth.uid()
      AND (mp.live_total_seconds > 0 OR mp.live_last_seen_at IS NOT NULL)
  );
$$;

REVOKE ALL ON FUNCTION public.attended_meeting(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.attended_meeting(uuid) TO authenticated;

DROP POLICY IF EXISTS "meeting_feedback_insert" ON public.meeting_feedback;
CREATE POLICY "meeting_feedback_insert"
  ON public.meeting_feedback FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.attended_meeting(meeting_id));

DROP POLICY IF EXISTS "meeting_feedback_update" ON public.meeting_feedback;
CREATE POLICY "meeting_feedback_update"
  ON public.meeting_feedback FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND public.attended_meeting(meeting_id));

DROP POLICY IF EXISTS "meeting_feedback_select" ON public.meeting_feedback;
CREATE POLICY "meeting_feedback_select"
  ON public.meeting_feedback FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.meetings m
      WHERE m.id = meeting_feedback.meeting_id AND m.created_by = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          p.is_admin = TRUE
          OR p.is_faculty = TRUE
          OR p.executive_role IS NOT NULL
          OR p.role IN ('super_admin', 'secretary')
        )
    )
  );

-- The live dot looks up who was seen in the last couple of minutes.
CREATE INDEX IF NOT EXISTS idx_meeting_participants_live_last_seen
  ON public.meeting_participants (live_last_seen_at)
  WHERE live_last_seen_at IS NOT NULL;
