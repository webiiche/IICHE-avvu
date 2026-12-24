-- Smash Off (badminton, women's singles) gets the same system as Kick Off: tournament setup, portal form sync, umpires,
-- toss, live point-by-point scoring, points table and winners.
-- Apply BEFORE the portal deploy that uses it. Safe to run again. Deletes nothing.
-- It also hides players' phone numbers, which 335 let anyone read.

-- 1) Managers: the same people as Kick Off (admins, faculty, Event and Logistics heads and co-heads).
CREATE OR REPLACE FUNCTION public.smashoff_can_manage()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT auth.uid() IS NOT NULL AND public.can_manage_kickoff(auth.uid()); $$;

-- 2) Umpires (portal members who run matches).
CREATE TABLE IF NOT EXISTS public.smashoff_umpires (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.smashoff_umpires ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS smashoff_umpires_manage ON public.smashoff_umpires;
CREATE POLICY smashoff_umpires_manage ON public.smashoff_umpires FOR ALL TO authenticated
  USING (public.smashoff_can_manage()) WITH CHECK (public.smashoff_can_manage());
DROP POLICY IF EXISTS smashoff_umpires_read_self ON public.smashoff_umpires;
CREATE POLICY smashoff_umpires_read_self ON public.smashoff_umpires FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.smashoff_is_official()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.smashoff_can_manage()
    OR EXISTS (SELECT 1 FROM public.smashoff_umpires u WHERE u.user_id = auth.uid())
  );
$$;
REVOKE ALL ON FUNCTION public.smashoff_is_official() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.smashoff_is_official() TO authenticated;

-- 3) Tournament settings.
ALTER TABLE public.smashoff_settings
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS tournament_name text NOT NULL DEFAULT 'Smash Off ''26',
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS venue text,
  ADD COLUMN IF NOT EXISTS start_date timestamptz,
  ADD COLUMN IF NOT EXISTS end_date timestamptz,
  ADD COLUMN IF NOT EXISTS registration_form_id uuid REFERENCES public.forms(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS points_win integer NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS points_loss integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS best_of integer NOT NULL DEFAULT 3 CHECK (best_of IN (1, 3, 5)),
  ADD COLUMN IF NOT EXISTS game_points integer NOT NULL DEFAULT 21 CHECK (game_points BETWEEN 5 AND 30),
  ADD COLUMN IF NOT EXISTS max_points integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS interval_seconds integer NOT NULL DEFAULT 60 CHECK (interval_seconds BETWEEN 0 AND 600),
  ADD COLUMN IF NOT EXISTS game_break_seconds integer NOT NULL DEFAULT 120 CHECK (game_break_seconds BETWEEN 0 AND 900),
  ADD COLUMN IF NOT EXISTS topper_player_id uuid REFERENCES public.smashoff_players(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS topper_note text,
  ADD COLUMN IF NOT EXISTS winner_player_id uuid REFERENCES public.smashoff_players(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS runner_up_player_id uuid REFERENCES public.smashoff_players(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS winner_note text;
ALTER TABLE public.smashoff_settings DROP CONSTRAINT IF EXISTS smashoff_settings_max_points_check;
ALTER TABLE public.smashoff_settings ADD CONSTRAINT smashoff_settings_max_points_check
  CHECK (max_points >= game_points AND max_points <= 60);
INSERT INTO public.smashoff_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 4) Players and matches.
ALTER TABLE public.smashoff_players
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS roll_number text,
  ADD COLUMN IF NOT EXISTS group_name text NOT NULL DEFAULT 'Group A',
  ADD COLUMN IF NOT EXISTS form_response_id uuid REFERENCES public.form_responses(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_smashoff_players_form_response
  ON public.smashoff_players(form_response_id) WHERE form_response_id IS NOT NULL;

ALTER TABLE public.smashoff_matches
  ADD COLUMN IF NOT EXISTS stage text NOT NULL DEFAULT 'knockout'
    CHECK (stage IN ('group', 'knockout', 'quarterfinal', 'semifinal', 'final')),
  ADD COLUMN IF NOT EXISTS group_name text,
  ADD COLUMN IF NOT EXISTS points jsonb NOT NULL DEFAULT '[0,0]'::jsonb,  -- score of the game being played
  ADD COLUMN IF NOT EXISTS server smallint CHECK (server IN (1, 2)),
  ADD COLUMN IF NOT EXISTS log jsonb NOT NULL DEFAULT '[]'::jsonb,         -- state before every point, for Undo
  ADD COLUMN IF NOT EXISTS toss_winner smallint CHECK (toss_winner IN (1, 2)),
  ADD COLUMN IF NOT EXISTS toss_choice text CHECK (toss_choice IN ('serve', 'receive', 'side')),
  ADD COLUMN IF NOT EXISTS toss_at timestamptz,
  ADD COLUMN IF NOT EXISTS players_confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS started_at timestamptz,
  ADD COLUMN IF NOT EXISTS finished_at timestamptz,
  ADD COLUMN IF NOT EXISTS break_kind text CHECK (break_kind IN ('interval', 'game')),
  ADD COLUMN IF NOT EXISTS break_until timestamptz,
  ADD COLUMN IF NOT EXISTS end_reason text CHECK (end_reason IN ('retired', 'walkover'));

-- 5) Who can read and add players. The public pages use the functions below, which never return phone or email.
DROP POLICY IF EXISTS "smashoff_players_select" ON public.smashoff_players;
CREATE POLICY "smashoff_players_select" ON public.smashoff_players FOR SELECT TO authenticated
  USING (public.smashoff_can_manage());

-- The short public form works only while registration is open and no portal form (which may have a fee) is linked.
CREATE OR REPLACE FUNCTION public.smashoff_quick_registration_open()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT COALESCE((SELECT registration_open AND registration_form_id IS NULL FROM public.smashoff_settings WHERE id = 1), false); $$;
GRANT EXECUTE ON FUNCTION public.smashoff_quick_registration_open() TO anon, authenticated;

DROP POLICY IF EXISTS "smashoff_players_insert" ON public.smashoff_players;
CREATE POLICY "smashoff_players_insert" ON public.smashoff_players FOR INSERT
  WITH CHECK (
    public.smashoff_can_manage()
    OR (
      status = 'pending' AND form_response_id IS NULL AND created_by IS NULL
      AND length(btrim(name)) BETWEEN 1 AND 100
      AND length(COALESCE(phone, '')) <= 20 AND length(COALESCE(email, '')) <= 200 AND length(COALESCE(roll_number, '')) <= 50
      AND public.smashoff_quick_registration_open()
    )
  );

-- 6) Every registration on the linked portal form becomes a player.
CREATE OR REPLACE FUNCTION public.smashoff_create_player_from_response(p_response_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_resp jsonb;
  v_form uuid;
  v_id uuid;
  v_payment uuid;
  v_name text;
BEGIN
  SELECT responses, form_id INTO v_resp, v_form FROM form_responses WHERE id = p_response_id;
  IF NOT FOUND THEN RETURN NULL; END IF;

  SELECT id INTO v_id FROM smashoff_players WHERE form_response_id = p_response_id;
  IF v_id IS NOT NULL THEN RETURN v_id; END IF;

  -- Only paid registrations become players when the form has a fee.
  IF public.form_fee_paise(v_form) > 0 THEN
    BEGIN
      v_payment := (v_resp -> '__payment' ->> 'id')::uuid;
    EXCEPTION WHEN others THEN
      v_payment := NULL;
    END;
    IF v_payment IS NULL OR NOT EXISTS (
      SELECT 1 FROM form_payments p WHERE p.id = v_payment AND p.form_id = v_form AND p.status = 'paid'
    ) THEN
      RETURN NULL;
    END IF;
  END IF;

  v_name := left(COALESCE(NULLIF(kickoff_pick_response(v_resp, 'player.*name', '^name$', 'full\s*name', 'your\s*name', 'participant', 'name'), ''), 'Registered player'), 100);
  INSERT INTO smashoff_players (name, phone, email, roll_number, status, form_response_id)
  VALUES (
    v_name,
    NULLIF(kickoff_pick_response(v_resp, 'phone', 'mobile', 'whats\s*app', 'contact'), ''),
    NULLIF(kickoff_pick_response(v_resp, 'e-?mail'), ''),
    NULLIF(kickoff_pick_response(v_resp, 'roll', 'reg.*(no|num)'), ''),
    'approved',
    p_response_id
  )
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.smashoff_create_player_from_response(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.form_responses_smashoff_autoplayer()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.is_test IS NOT TRUE
     AND NEW.form_id = (SELECT registration_form_id FROM smashoff_settings WHERE id = 1) THEN
    BEGIN
      PERFORM smashoff_create_player_from_response(NEW.id);
    EXCEPTION WHEN OTHERS THEN
      -- Never block a (paid) registration; managers can still press Sync.
      RAISE WARNING 'smashoff player creation failed for %: %', NEW.id, SQLERRM;
    END;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.form_responses_smashoff_autoplayer() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS form_responses_smashoff_autoplayer ON public.form_responses;
CREATE TRIGGER form_responses_smashoff_autoplayer
  AFTER INSERT ON public.form_responses
  FOR EACH ROW EXECUTE FUNCTION public.form_responses_smashoff_autoplayer();

-- Registrations sent before the form was linked. Returns how many players were added.
CREATE OR REPLACE FUNCTION public.smashoff_sync_registrations()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  r record;
  v_count integer := 0;
BEGIN
  IF NOT smashoff_can_manage() THEN
    RAISE EXCEPTION 'Only Smash Off managers can sync registrations.';
  END IF;
  FOR r IN
    SELECT fr.id FROM form_responses fr
    WHERE fr.is_test IS NOT TRUE
      AND fr.form_id = (SELECT registration_form_id FROM smashoff_settings WHERE id = 1)
      AND NOT EXISTS (SELECT 1 FROM smashoff_players p WHERE p.form_response_id = fr.id)
    ORDER BY fr.created_at
  LOOP
    IF smashoff_create_player_from_response(r.id) IS NOT NULL THEN v_count := v_count + 1; END IF;
  END LOOP;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.smashoff_sync_registrations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.smashoff_sync_registrations() TO authenticated;

-- 7) Everything an umpire does in a match. Points are saved one by one, so the public page is live.
CREATE OR REPLACE FUNCTION public.smashoff_match_control(
  p_match_id uuid,
  p_action text,
  p_side integer DEFAULT NULL,   -- 1 or 2: who served first, won the point, retired or did not turn up
  p_seq integer DEFAULT NULL,    -- number of saved steps on the umpire's screen, so a point is never counted twice
  p_choice text DEFAULT NULL,
  p_games jsonb DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  m smashoff_matches%ROWTYPE;
  s smashoff_settings%ROWTYPE;
  v_need int;
  v_mid int;
  v_snap jsonb;
  v_was uuid;
  v_g jsonb;
  a int;
  b int;
  hi int;
  lo int;
  w1 int := 0;
  w2 int := 0;
BEGIN
  IF NOT smashoff_is_official() THEN
    RAISE EXCEPTION 'Only Smash Off umpires and managers can do this.';
  END IF;
  SELECT * INTO m FROM smashoff_matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Match not found.'; END IF;
  IF m.player1_id IS NULL OR m.player2_id IS NULL THEN RAISE EXCEPTION 'This match does not have two players.'; END IF;
  SELECT * INTO s FROM smashoff_settings WHERE id = 1;
  v_need := s.best_of / 2 + 1;
  v_mid := (s.game_points + 1) / 2;
  v_was := m.winner_id;

  IF p_side IS NOT NULL AND p_side NOT IN (1, 2) THEN RAISE EXCEPTION 'Pick one of the two players.'; END IF;
  IF p_action IN ('start', 'point', 'retire', 'walkover') AND p_side IS NULL THEN RAISE EXCEPTION 'Pick a player first.'; END IF;
  IF p_action IN ('point', 'undo', 'retire', 'walkover', 'set_games')
     AND p_seq IS DISTINCT FROM jsonb_array_length(m.log) THEN
    RAISE EXCEPTION 'The score has just changed. Check it and try again.';
  END IF;

  v_snap := jsonb_build_object('g', m.games, 'p', m.points, 's', m.server, 'st', m.status, 'at', m.started_at);

  IF p_action = 'toss' THEN
    IF m.toss_at IS NOT NULL THEN RAISE EXCEPTION 'The toss is already done.'; END IF;
    m.toss_winner := CASE WHEN random() < 0.5 THEN 1 ELSE 2 END;
    m.toss_choice := NULL;
    m.toss_at := now();

  ELSIF p_action = 'toss_choice' THEN
    IF m.toss_at IS NULL THEN RAISE EXCEPTION 'Do the toss first.'; END IF;
    IF m.status <> 'scheduled' THEN RAISE EXCEPTION 'The match has already started.'; END IF;
    m.toss_choice := p_choice;
    m.server := CASE p_choice WHEN 'serve' THEN m.toss_winner WHEN 'receive' THEN 3 - m.toss_winner ELSE NULL END;

  ELSIF p_action = 'reset_toss' THEN
    IF NOT smashoff_can_manage() THEN RAISE EXCEPTION 'Only managers can reset the toss.'; END IF;
    IF m.status <> 'scheduled' THEN RAISE EXCEPTION 'The match has already started.'; END IF;
    m.toss_winner := NULL; m.toss_choice := NULL; m.toss_at := NULL; m.server := NULL;

  ELSIF p_action = 'confirm_players' THEN
    m.players_confirmed_at := now();

  ELSIF p_action = 'start' THEN
    IF m.status <> 'scheduled' THEN RAISE EXCEPTION 'The match has already started.'; END IF;
    m.server := p_side;
    m.status := 'live';
    m.started_at := now();

  ELSIF p_action = 'point' THEN
    IF m.status <> 'live' THEN RAISE EXCEPTION 'Start the match first.'; END IF;
    m.log := m.log || jsonb_build_array(v_snap);
    m.break_kind := NULL; m.break_until := NULL;
    a := (m.points ->> 0)::int + CASE WHEN p_side = 1 THEN 1 ELSE 0 END;
    b := (m.points ->> 1)::int + CASE WHEN p_side = 2 THEN 1 ELSE 0 END;
    hi := GREATEST(a, b); lo := LEAST(a, b);
    m.server := p_side;
    IF hi >= s.max_points OR (hi >= s.game_points AND hi - lo >= 2) THEN
      m.games := m.games || jsonb_build_array(jsonb_build_array(a, b));
      m.points := '[0,0]'::jsonb;
      SELECT count(*) FILTER (WHERE (g ->> 0)::int > (g ->> 1)::int), count(*) FILTER (WHERE (g ->> 1)::int > (g ->> 0)::int)
        INTO w1, w2 FROM jsonb_array_elements(m.games) g;
      IF GREATEST(w1, w2) >= v_need THEN
        m.status := 'completed';
        m.winner_id := CASE WHEN w1 > w2 THEN m.player1_id ELSE m.player2_id END;
        m.finished_at := now();
      ELSIF s.game_break_seconds > 0 THEN
        m.break_kind := 'game';
        m.break_until := now() + make_interval(secs => s.game_break_seconds);
      END IF;
    ELSE
      m.points := jsonb_build_array(a, b);
      -- The first player to reach 11 (half of the game) gives both a short rest.
      IF hi = v_mid AND lo < v_mid AND s.interval_seconds > 0
         AND (CASE WHEN p_side = 1 THEN a ELSE b END) = v_mid THEN
        m.break_kind := 'interval';
        m.break_until := now() + make_interval(secs => s.interval_seconds);
      END IF;
    END IF;

  ELSIF p_action = 'end_break' THEN
    m.break_kind := NULL; m.break_until := NULL;

  ELSIF p_action = 'undo' THEN
    IF jsonb_array_length(m.log) = 0 THEN RAISE EXCEPTION 'Nothing to undo.'; END IF;
    v_snap := m.log -> -1;
    m.log := m.log - (-1);
    m.games := v_snap -> 'g';
    m.points := v_snap -> 'p';
    m.server := (v_snap ->> 's')::smallint;
    m.status := v_snap ->> 'st';
    m.started_at := (v_snap ->> 'at')::timestamptz;
    m.winner_id := NULL; m.finished_at := NULL; m.end_reason := NULL;
    m.break_kind := NULL; m.break_until := NULL;

  ELSIF p_action IN ('retire', 'walkover') THEN
    IF m.status = 'completed' THEN RAISE EXCEPTION 'The match is already finished.'; END IF;
    IF p_action = 'retire' AND m.status <> 'live' THEN RAISE EXCEPTION 'Start the match first, or use walkover.'; END IF;
    IF p_action = 'walkover' AND m.status <> 'scheduled' THEN RAISE EXCEPTION 'The match has started. Use retired.'; END IF;
    m.log := m.log || jsonb_build_array(v_snap);
    m.status := 'completed';
    m.end_reason := CASE p_action WHEN 'retire' THEN 'retired' ELSE 'walkover' END;
    m.winner_id := CASE WHEN p_side = 1 THEN m.player2_id ELSE m.player1_id END;
    m.finished_at := now();
    m.break_kind := NULL; m.break_until := NULL;

  ELSIF p_action = 'set_games' THEN
    -- Typing in final game scores, for a match scored on paper or a correction.
    IF p_games IS NULL OR jsonb_typeof(p_games) <> 'array' OR jsonb_array_length(p_games) NOT BETWEEN 1 AND s.best_of THEN
      RAISE EXCEPTION 'Enter between 1 and % game scores.', s.best_of;
    END IF;
    FOR v_g IN SELECT * FROM jsonb_array_elements(p_games) LOOP
      IF GREATEST(w1, w2) >= v_need THEN RAISE EXCEPTION 'The match was already won before the last game.'; END IF;
      IF jsonb_typeof(v_g) <> 'array' OR jsonb_array_length(v_g) <> 2 THEN RAISE EXCEPTION 'Each game needs two scores.'; END IF;
      a := (v_g ->> 0)::int; b := (v_g ->> 1)::int;
      hi := GREATEST(a, b); lo := LEAST(a, b);
      IF lo < 0 OR NOT (
        (hi = s.game_points AND hi - lo >= 2)
        OR (hi > s.game_points AND hi < s.max_points AND hi - lo = 2)
        OR (hi = s.max_points AND hi > s.game_points AND hi - lo IN (1, 2))
        OR (hi = s.max_points AND hi = s.game_points AND lo < hi)
      ) THEN
        RAISE EXCEPTION 'Game score %-% is not possible: play to %, win by 2, first to % at most.', a, b, s.game_points, s.max_points;
      END IF;
      IF a > b THEN w1 := w1 + 1; ELSE w2 := w2 + 1; END IF;
    END LOOP;
    m.log := m.log || jsonb_build_array(v_snap);
    m.games := p_games;
    m.points := '[0,0]'::jsonb;
    m.end_reason := NULL; m.break_kind := NULL; m.break_until := NULL;
    m.started_at := COALESCE(m.started_at, now());
    m.server := COALESCE(m.server, 1);
    IF GREATEST(w1, w2) >= v_need THEN
      m.status := 'completed';
      m.winner_id := CASE WHEN w1 > w2 THEN m.player1_id ELSE m.player2_id END;
      m.finished_at := COALESCE(m.finished_at, now());
    ELSE
      m.status := 'live'; m.winner_id := NULL; m.finished_at := NULL;
    END IF;

  ELSIF p_action = 'reset' THEN
    IF NOT smashoff_can_manage() THEN RAISE EXCEPTION 'Only managers can reset a match.'; END IF;
    m.games := '[]'::jsonb; m.points := '[0,0]'::jsonb; m.log := '[]'::jsonb; m.server := NULL;
    m.status := 'scheduled'; m.winner_id := NULL; m.end_reason := NULL;
    m.toss_winner := NULL; m.toss_choice := NULL; m.toss_at := NULL; m.players_confirmed_at := NULL;
    m.started_at := NULL; m.finished_at := NULL; m.break_kind := NULL; m.break_until := NULL;

  ELSE
    RAISE EXCEPTION 'Unknown action.';
  END IF;

  -- The next knockout round was drawn from this result, so it must not change underneath it.
  IF v_was IS NOT NULL AND m.stage <> 'group' AND m.winner_id IS DISTINCT FROM v_was
     AND EXISTS (SELECT 1 FROM smashoff_matches n WHERE n.stage <> 'group' AND n.round > m.round
                 AND v_was IN (n.player1_id, n.player2_id)) THEN
    RAISE EXCEPTION 'The winner already has a match in the next round. Delete that match first.';
  END IF;

  UPDATE smashoff_matches SET
    games = m.games, points = m.points, log = m.log, server = m.server, status = m.status, winner_id = m.winner_id,
    toss_winner = m.toss_winner, toss_choice = m.toss_choice, toss_at = m.toss_at, players_confirmed_at = m.players_confirmed_at,
    started_at = m.started_at, finished_at = m.finished_at, break_kind = m.break_kind, break_until = m.break_until,
    end_reason = m.end_reason, updated_at = now()
  WHERE id = m.id;
  RETURN (to_jsonb(m) - 'log' - 'created_by') || jsonb_build_object('seq', jsonb_array_length(m.log));
END;
$$;
REVOKE ALL ON FUNCTION public.smashoff_match_control(uuid, text, integer, integer, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.smashoff_match_control(uuid, text, integer, integer, text, jsonb) TO authenticated;

-- 8) Everything the public Smash Off pages show, in one call. No phone numbers, emails or roll numbers.
CREATE OR REPLACE FUNCTION public.get_smashoff_public_bundle()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'server_time', now(),
    'settings', (SELECT to_jsonb(s) FROM smashoff_settings s WHERE s.id = 1),
    'form', (
      SELECT jsonb_build_object('id', f.id, 'title', f.title, 'is_active', f.is_active, 'fee_paise', public.form_fee_paise(f.id))
      FROM smashoff_settings s JOIN forms f ON f.id = s.registration_form_id WHERE s.id = 1
    ),
    'pending_count', (SELECT count(*) FROM smashoff_players WHERE status = 'pending'),
    'players', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'status', p.status, 'group_name', p.group_name) ORDER BY p.created_at)
      FROM smashoff_players p WHERE p.status = 'approved'
    ), '[]'::jsonb),
    'matches', COALESCE((
      SELECT jsonb_agg(
        (to_jsonb(m) - 'log' - 'created_by') || jsonb_build_object(
          'seq', jsonb_array_length(m.log),
          'player1_name', p1.name,
          'player2_name', p2.name
        ) ORDER BY m.scheduled_at NULLS LAST, m.round, m.created_at)
      FROM smashoff_matches m
      LEFT JOIN smashoff_players p1 ON p1.id = m.player1_id
      LEFT JOIN smashoff_players p2 ON p2.id = m.player2_id
    ), '[]'::jsonb)
  );
$$;
GRANT EXECUTE ON FUNCTION public.get_smashoff_public_bundle() TO anon, authenticated;

-- 9) "My Matches": the signed-in player's own registration on the linked form.
CREATE OR REPLACE FUNCTION public.get_my_smashoff()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'is_official', smashoff_is_official(),
    'registration', (
      SELECT jsonb_build_object('submitted_at', r.created_at, 'player_id', p.id, 'name', p.name, 'status', p.status, 'group_name', p.group_name)
      FROM form_responses r
      LEFT JOIN smashoff_players p ON p.form_response_id = r.id
      WHERE auth.uid() IS NOT NULL AND r.user_id = auth.uid() AND r.is_test IS NOT TRUE
        AND r.form_id = (SELECT registration_form_id FROM smashoff_settings WHERE id = 1)
      ORDER BY r.created_at DESC LIMIT 1
    )
  );
$$;
REVOKE ALL ON FUNCTION public.get_my_smashoff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_smashoff() TO authenticated;

NOTIFY pgrst, 'reload schema';

-- Report only: every row should say "on".
SELECT 'smash off: setup, umpires and live scoring' AS item,
       CASE WHEN to_regprocedure('public.smashoff_match_control(uuid,text,integer,integer,text,jsonb)') IS NOT NULL
             AND to_regprocedure('public.get_smashoff_public_bundle()') IS NOT NULL
             AND to_regclass('public.smashoff_umpires') IS NOT NULL THEN 'on' ELSE 'MISSING' END AS result
UNION ALL
SELECT 'smash off: phone numbers hidden from the public',
       CASE WHEN EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'smashoff_players' AND cmd = 'SELECT')
             AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'smashoff_players'
                             AND cmd IN ('SELECT', 'ALL') AND qual NOT LIKE '%smashoff_can_manage%') THEN 'on' ELSE 'CHECK' END
UNION ALL
SELECT 'smash off: form registrations become players',
       CASE WHEN EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'form_responses_smashoff_autoplayer' AND tgenabled <> 'D') THEN 'on' ELSE 'MISSING' END;
