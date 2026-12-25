-- Kick Off: no draws and no extra time. A match level at full time goes straight to penalties,
-- then sudden death. The points_draw, extra_half_duration_seconds and extra_* phases stay in the
-- schema but are no longer used.

-- Winner of a shootout, or NULL while it is undecided (same rules as shootoutState() in lib/kickoff.ts).
CREATE OR REPLACE FUNCTION public.kickoff_shootout_winner(p_kicks jsonb, p_team1 uuid, p_team2 uuid, p_per_team int)
RETURNS uuid
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  n1 int; n2 int; s1 int; s2 int; v_limit int;
BEGIN
  SELECT
    count(*) FILTER (WHERE (k->>'team_id')::uuid = p_team1),
    count(*) FILTER (WHERE (k->>'team_id')::uuid = p_team2),
    count(*) FILTER (WHERE (k->>'team_id')::uuid = p_team1 AND (k->>'scored')::boolean),
    count(*) FILTER (WHERE (k->>'team_id')::uuid = p_team2 AND (k->>'scored')::boolean)
  INTO n1, n2, s1, s2
  FROM jsonb_array_elements(COALESCE(p_kicks, '[]'::jsonb)) k;

  v_limit := GREATEST(COALESCE(p_per_team, 5), 1, n1, n2);
  IF s1 > s2 + (v_limit - n2) THEN RETURN p_team1; END IF;
  IF s2 > s1 + (v_limit - n1) THEN RETURN p_team2; END IF;
  RETURN NULL;
END;
$$;

-- However a match is finished (timer, score form or admin edit), it needs a winner.
CREATE OR REPLACE FUNCTION public.kickoff_match_needs_winner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_s1 int := COALESCE(NEW.team1_score, 0);
  v_s2 int := COALESCE(NEW.team2_score, 0);
  v_per int;
BEGIN
  IF TG_OP = 'INSERT' OR NEW.timer_phase IS DISTINCT FROM OLD.timer_phase THEN
    IF NEW.timer_phase IN ('extra_first_half', 'extra_break', 'extra_second_half') THEN
      RAISE EXCEPTION 'There is no extra time. A level match goes straight to penalties.';
    END IF;
    IF NEW.timer_phase = 'penalties' AND v_s1 <> v_s2 THEN
      RAISE EXCEPTION 'Penalties are only for a match that is level at full time.';
    END IF;
  END IF;

  IF NOT (COALESCE(NEW.completed, false) OR COALESCE(NEW.status, '') = 'completed') THEN
    NEW.winner_team_id := NULL;
    RETURN NEW;
  END IF;

  -- An already finished match whose result is untouched: an admin may still correct the winner.
  IF TG_OP = 'UPDATE'
    AND (COALESCE(OLD.completed, false) OR COALESCE(OLD.status, '') = 'completed')
    AND NEW.team1_score IS NOT DISTINCT FROM OLD.team1_score
    AND NEW.team2_score IS NOT DISTINCT FROM OLD.team2_score
    AND NEW.penalty_kicks IS NOT DISTINCT FROM OLD.penalty_kicks
    AND (NEW.winner_team_id IS NOT NULL OR OLD.winner_team_id IS NULL)
  THEN
    RETURN NEW;
  END IF;

  IF v_s1 > v_s2 THEN
    NEW.winner_team_id := NEW.team1_id;
  ELSIF v_s2 > v_s1 THEN
    NEW.winner_team_id := NEW.team2_id;
  ELSE
    SELECT penalties_per_team INTO v_per FROM public.tournament_settings ORDER BY updated_at DESC NULLS LAST LIMIT 1;
    NEW.winner_team_id := public.kickoff_shootout_winner(NEW.penalty_kicks, NEW.team1_id, NEW.team2_id, v_per);
    IF NEW.winner_team_id IS NULL THEN
      RAISE EXCEPTION 'No draws: this match is level, so finish the penalty shootout first.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.kickoff_match_needs_winner() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS kickoff_match_needs_winner ON public.kickoff_matches;
CREATE TRIGGER kickoff_match_needs_winner
  BEFORE INSERT OR UPDATE ON public.kickoff_matches
  FOR EACH ROW EXECUTE FUNCTION public.kickoff_match_needs_winner();

CREATE OR REPLACE FUNCTION public.kickoff_record_penalty(
  p_match_id uuid,
  p_team_id uuid,
  p_scored boolean,
  p_player_name text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match public.kickoff_matches%ROWTYPE;
  v_kicks jsonb;
  v_per int;
  v_own int;
  v_other int;
BEGIN
  IF NOT public.kickoff_is_official() THEN
    RAISE EXCEPTION 'Only match officials can record penalty kicks.';
  END IF;

  SELECT * INTO v_match FROM public.kickoff_matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found.';
  END IF;
  IF p_team_id IS NULL OR p_team_id NOT IN (v_match.team1_id, v_match.team2_id) THEN
    RAISE EXCEPTION 'Team is not part of this match.';
  END IF;
  IF COALESCE(v_match.completed, false) OR v_match.status = 'completed' THEN
    RAISE EXCEPTION 'This match is already finished.';
  END IF;
  IF COALESCE(v_match.team1_score, 0) <> COALESCE(v_match.team2_score, 0) THEN
    RAISE EXCEPTION 'Penalties are only for a match that is level at full time.';
  END IF;

  SELECT GREATEST(COALESCE(penalties_per_team, 5), 1) INTO v_per
  FROM public.tournament_settings ORDER BY updated_at DESC NULLS LAST LIMIT 1;
  v_per := COALESCE(v_per, 5);
  v_kicks := COALESCE(v_match.penalty_kicks, '[]'::jsonb);

  IF public.kickoff_shootout_winner(v_kicks, v_match.team1_id, v_match.team2_id, v_per) IS NOT NULL THEN
    RAISE EXCEPTION 'The shootout is already decided.';
  END IF;

  SELECT
    count(*) FILTER (WHERE (k->>'team_id')::uuid = p_team_id),
    count(*) FILTER (WHERE (k->>'team_id')::uuid <> p_team_id)
  INTO v_own, v_other
  FROM jsonb_array_elements(v_kicks) k;
  IF v_own >= v_per AND v_own > v_other THEN
    RAISE EXCEPTION 'The other team kicks next.';
  END IF;

  v_kicks := v_kicks || jsonb_build_array(jsonb_build_object(
    'id', gen_random_uuid(),
    'team_id', p_team_id,
    'scored', COALESCE(p_scored, false),
    'player_name', NULLIF(trim(COALESCE(p_player_name, '')), ''),
    'at', now()
  ));

  UPDATE public.kickoff_matches
  SET timer_phase = 'penalties',
      timer_status = 'stopped',
      timer_started_at = NULL,
      status = 'live',
      penalty_kicks = v_kicks,
      penalty_team1_score = (SELECT count(*) FROM jsonb_array_elements(v_kicks) k
                             WHERE (k->>'team_id')::uuid = v_match.team1_id AND (k->>'scored')::boolean),
      penalty_team2_score = (SELECT count(*) FROM jsonb_array_elements(v_kicks) k
                             WHERE (k->>'team_id')::uuid = v_match.team2_id AND (k->>'scored')::boolean),
      updated_at = now()
  WHERE id = p_match_id
  RETURNING * INTO v_match;

  RETURN to_jsonb(v_match);
END;
$$;
REVOKE ALL ON FUNCTION public.kickoff_record_penalty(uuid, uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kickoff_record_penalty(uuid, uuid, boolean, text) TO authenticated;
