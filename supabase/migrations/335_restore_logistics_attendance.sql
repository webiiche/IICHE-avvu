-- Event-day attendance: Event and Logistics must be able to mark again.
-- Keep per-event selected takers from 334; restore the wing grant that 334 removed.

CREATE OR REPLACE FUNCTION public.can_mark_event_attendance(p_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
        AND (p.is_admin = TRUE OR p.role IN ('super_admin', 'secretary'))
    )
    OR EXISTS (
      SELECT 1
      FROM committee_members cm
      JOIN committees c ON c.id = cm.committee_id
      WHERE cm.user_id = auth.uid()
        AND lower(c.name) LIKE '%event%'
        AND lower(c.name) LIKE '%logistics%'
    )
    OR EXISTS (
      SELECT 1 FROM event_attendance_managers m
      WHERE m.event_id = p_event_id AND m.user_id = auth.uid()
    );
$$;

GRANT EXECUTE ON FUNCTION public.can_mark_event_attendance(uuid) TO authenticated;
