-- Indexes for event-day attendance loads.
-- event_participants is read per open client (list + live counter), and
-- form_responses is read per registration submission.

CREATE INDEX IF NOT EXISTS idx_event_participants_event_created
  ON public.event_participants (event_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_event_participants_event_attendance
  ON public.event_participants (event_id, attendance_status);

CREATE INDEX IF NOT EXISTS idx_form_responses_form_created
  ON public.form_responses (form_id, created_at DESC);

ANALYZE public.event_participants;
ANALYZE public.form_responses;
