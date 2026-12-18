-- Meeting-room indexes.
-- Migration 330 covered chat + notifications; this covers the meeting tables
-- (attendance gate polling and participant lists on /meet and /meetings).
-- Safe to run multiple times.

CREATE INDEX IF NOT EXISTS idx_meeting_attendance_meeting
  ON public.meeting_attendance (meeting_id);

CREATE INDEX IF NOT EXISTS idx_meeting_participants_meeting_user
  ON public.meeting_participants (meeting_id, user_id);

CREATE INDEX IF NOT EXISTS idx_meeting_participants_user
  ON public.meeting_participants (user_id);

ANALYZE public.meeting_attendance;
ANALYZE public.meeting_participants;
