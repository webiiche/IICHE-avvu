-- Kick Off: a finished match could be put back to "Live" by pressing Start or Resume on its clock,
-- because that changed the status but left the match marked as completed.
-- To really reopen a match, use "Jump to" a phase or set the status to Live in the score form.
CREATE OR REPLACE FUNCTION public.kickoff_finished_match_stays_finished()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT COALESCE(NEW.completed, false) THEN
    RETURN NEW;
  END IF;

  IF COALESCE(OLD.completed, false) AND NEW.status = 'live'
    AND (OLD.status IS DISTINCT FROM 'live' OR NEW.timer_started_at IS DISTINCT FROM OLD.timer_started_at) THEN
    RAISE EXCEPTION 'This match is already finished, so its clock cannot be started again.';
  END IF;

  -- However the match was finished (End Match or the score form), its clock stops too.
  IF NEW.status = 'completed' THEN
    NEW.timer_phase := 'completed';
    NEW.timer_status := 'stopped';
    NEW.timer_started_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.kickoff_finished_match_stays_finished() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS kickoff_finished_match_stays_finished ON public.kickoff_matches;
CREATE TRIGGER kickoff_finished_match_stays_finished
  BEFORE UPDATE ON public.kickoff_matches
  FOR EACH ROW EXECUTE FUNCTION public.kickoff_finished_match_stays_finished();

-- Repair matches already stuck this way (Astra FC 1-2 DOOMED FC, 29 Dec 2026). Scores and winners stay as they are.
UPDATE public.kickoff_matches
SET status = 'completed', updated_at = now()
WHERE completed AND status = 'live';
