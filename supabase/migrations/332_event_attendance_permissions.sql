-- Restrict event attendance marking to portal admins and the Event & Logistics wing.
-- Enforced at the database level with a trigger, so it applies no matter which
-- screen or client performs the update. Non-attendance updates (e.g. qr_data)
-- remain allowed for everyone with the existing RLS policies.

CREATE OR REPLACE FUNCTION public.can_mark_event_attendance()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    -- Portal admin: is_admin flag, or super_admin / secretary role
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
        AND (p.is_admin = TRUE OR p.role IN ('super_admin', 'secretary'))
    )
    -- Event & Logistics wing member
    OR EXISTS (
      SELECT 1
      FROM committee_members cm
      JOIN committees c ON c.id = cm.committee_id
      WHERE cm.user_id = auth.uid()
        AND lower(c.name) LIKE '%event%'
        AND lower(c.name) LIKE '%logistics%'
    );
$$;

CREATE OR REPLACE FUNCTION public.guard_event_attendance_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.attendance_status IS DISTINCT FROM OLD.attendance_status
     OR NEW.attended_at IS DISTINCT FROM OLD.attended_at THEN
    IF NOT public.can_mark_event_attendance() THEN
      RAISE EXCEPTION 'Only admins and the Event & Logistics wing can mark attendance';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_event_attendance ON public.event_participants;
CREATE TRIGGER guard_event_attendance
  BEFORE UPDATE ON public.event_participants
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_event_attendance_update();

GRANT EXECUTE ON FUNCTION public.can_mark_event_attendance() TO authenticated;
