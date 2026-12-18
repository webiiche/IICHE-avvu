-- Per-event attendance takers: admins select who can mark attendance for an event.
-- Admins always retain access; the fixed Event & Logistics grant is removed.

CREATE TABLE IF NOT EXISTS public.event_attendance_managers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz DEFAULT now(),
  UNIQUE (event_id, user_id)
);

ALTER TABLE public.event_attendance_managers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attendance_managers_select" ON public.event_attendance_managers;
CREATE POLICY "attendance_managers_select"
  ON public.event_attendance_managers FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "attendance_managers_insert" ON public.event_attendance_managers;
CREATE POLICY "attendance_managers_insert"
  ON public.event_attendance_managers FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (p.is_admin = TRUE OR p.role IN ('super_admin', 'secretary'))
    )
  );

DROP POLICY IF EXISTS "attendance_managers_delete" ON public.event_attendance_managers;
CREATE POLICY "attendance_managers_delete"
  ON public.event_attendance_managers FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (p.is_admin = TRUE OR p.role IN ('super_admin', 'secretary'))
    )
  );

-- Replace the old rule (admin or Event & Logistics) with: admin, or selected for this event.
DROP FUNCTION IF EXISTS public.can_mark_event_attendance();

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
      SELECT 1 FROM event_attendance_managers m
      WHERE m.event_id = p_event_id AND m.user_id = auth.uid()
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
    IF NOT public.can_mark_event_attendance(NEW.event_id) THEN
      RAISE EXCEPTION 'Only admins and selected attendance takers can mark attendance';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

GRANT EXECUTE ON FUNCTION public.can_mark_event_attendance(uuid) TO authenticated;
