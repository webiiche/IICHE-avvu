-- Track how attendance was marked: 'qr' (scanned) vs 'manual' (button).
-- On-site registrations are marked present at insert and keep this NULL;
-- the UI shows them as "On-site" via registration_source.

ALTER TABLE public.event_participants
  ADD COLUMN IF NOT EXISTS attendance_marked_via text;
