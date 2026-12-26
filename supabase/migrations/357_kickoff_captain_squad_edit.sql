-- Kick Off: a team can be allowed to change its own squad, vice captain included. The captain cannot be changed.
--  * kickoff_teams.squad_edit_open turns it on for one team (off for everyone else). Only Kick Off managers can switch it.
--  * The team signs in with the account that registered it, on /kickoff/squad.
--  * It closes by itself once a match of the team has a toss, confirmed squads or has started.

ALTER TABLE public.kickoff_teams ADD COLUMN IF NOT EXISTS squad_edit_open boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.kickoff_squad_edit_locked(p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM kickoff_matches m
    WHERE p_team_id IN (m.team1_id, m.team2_id)
      AND (m.toss_at IS NOT NULL OR m.squad_confirmed_at IS NOT NULL
           OR COALESCE(m.completed, false) OR COALESCE(m.status, 'scheduled') <> 'scheduled')
  );
$$;
REVOKE ALL ON FUNCTION public.kickoff_squad_edit_locked(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_my_editable_kickoff_squads()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', t.id,
    'name', t.name,
    'captain_name', t.captain_name,
    'vice_captain_name', t.vice_captain_name,
    'locked', kickoff_squad_edit_locked(t.id),
    'players', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'roll_number', p.roll_number, 'role_type', COALESCE(p.role_type, 'starter')
      ) ORDER BY COALESCE(p.jersey_number, 999), p.created_at), '[]'::jsonb)
      FROM kickoff_players p WHERE p.team_id = t.id
    )
  ) ORDER BY t.name), '[]'::jsonb)
  FROM kickoff_teams t
  WHERE t.squad_edit_open AND t.id = ANY (kickoff_my_team_ids());
$$;
REVOKE ALL ON FUNCTION public.get_my_editable_kickoff_squads() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_editable_kickoff_squads() TO authenticated;

-- p_players: everyone except the captain, as [{"id": uuid or null, "name", "roll_number", "role_type", "vice": bool}].
-- Players left out are removed. The captain's own row and the captain fields of the team are never written.
CREATE OR REPLACE FUNCTION public.save_my_kickoff_squad(p_team_id uuid, p_players jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team kickoff_teams%ROWTYPE;
  v_captain kickoff_players%ROWTYPE;
  v_need int;
  v_keep uuid[];
  v_vice text;
  r record;
BEGIN
  SELECT * INTO v_team FROM kickoff_teams WHERE id = p_team_id AND id = ANY (kickoff_my_team_ids()) FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Please sign in with the email that registered this team.';
  END IF;
  IF NOT v_team.squad_edit_open THEN
    RAISE EXCEPTION 'Squad changes are not open for your team.';
  END IF;
  IF kickoff_squad_edit_locked(p_team_id) THEN
    RAISE EXCEPTION 'Squad changes are closed because your match has begun.';
  END IF;

  SELECT * INTO v_captain FROM kickoff_players
  WHERE team_id = p_team_id AND kickoff_plain_name(name) = kickoff_plain_name(v_team.captain_name)
  ORDER BY jersey_number NULLS LAST, created_at LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The captain is missing from this squad. Please contact the organisers.';
  END IF;

  IF p_players IS NULL OR jsonb_typeof(p_players) <> 'array' OR jsonb_array_length(p_players) > 9 THEN
    RAISE EXCEPTION 'A squad has at most 10 players, captain included.';
  END IF;

  CREATE TEMP TABLE IF NOT EXISTS _squad_edit (ord bigint, id uuid, name text, roll text, role_type text, vice boolean) ON COMMIT DROP;
  TRUNCATE _squad_edit;
  INSERT INTO _squad_edit
  SELECT e.ord, NULLIF(e.x ->> 'id', '')::uuid,
         btrim(regexp_replace(COALESCE(e.x ->> 'name', ''), '\s+', ' ', 'g')),
         upper(btrim(COALESCE(e.x ->> 'roll_number', ''))),
         CASE WHEN e.x ->> 'role_type' = 'sub' THEN 'sub' ELSE 'starter' END,
         COALESCE((e.x ->> 'vice')::boolean, false)
  FROM jsonb_array_elements(p_players) WITH ORDINALITY AS e(x, ord);

  IF EXISTS (SELECT 1 FROM _squad_edit s WHERE kickoff_plain_name(s.name) = '' OR s.roll = '' OR length(s.name) > 80 OR length(s.roll) > 40) THEN
    RAISE EXCEPTION 'Every player needs a name and a roll number.';
  END IF;
  IF EXISTS (SELECT 1 FROM _squad_edit s WHERE kickoff_plain_name(s.name) = kickoff_plain_name(v_team.captain_name) OR s.roll = upper(btrim(v_captain.roll_number))) THEN
    RAISE EXCEPTION 'The captain is already in the squad and cannot be changed.';
  END IF;
  IF EXISTS (SELECT 1 FROM _squad_edit s GROUP BY kickoff_plain_name(s.name) HAVING count(*) > 1)
     OR EXISTS (SELECT 1 FROM _squad_edit s GROUP BY s.roll HAVING count(*) > 1)
     OR EXISTS (SELECT 1 FROM _squad_edit s WHERE s.id IS NOT NULL GROUP BY s.id HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'The same player is listed twice.';
  END IF;
  IF EXISTS (SELECT 1 FROM _squad_edit s WHERE s.id IS NOT NULL
             AND (s.id = v_captain.id OR NOT EXISTS (SELECT 1 FROM kickoff_players p WHERE p.id = s.id AND p.team_id = p_team_id))) THEN
    RAISE EXCEPTION 'The squad changed since you opened it. Please reload the page.';
  END IF;
  IF (SELECT count(*) FROM _squad_edit s WHERE s.vice) <> 1 THEN
    RAISE EXCEPTION 'Choose one vice captain.';
  END IF;

  SELECT COALESCE(playing_count, 7) INTO v_need FROM tournament_settings ORDER BY updated_at DESC NULLS LAST LIMIT 1;
  v_need := COALESCE(v_need, 7);
  IF (SELECT count(*) FROM _squad_edit s WHERE s.role_type = 'starter')
     + (CASE WHEN COALESCE(v_captain.role_type, 'starter') = 'sub' THEN 0 ELSE 1 END) <> v_need THEN
    RAISE EXCEPTION 'Mark exactly % players as playing, captain included.', v_need;
  END IF;

  SELECT COALESCE(array_agg(s.id), '{}'::uuid[]) INTO v_keep FROM _squad_edit s WHERE s.id IS NOT NULL;
  DELETE FROM kickoff_players p WHERE p.team_id = p_team_id AND p.id <> v_captain.id AND NOT (p.id = ANY (v_keep));

  FOR r IN SELECT * FROM _squad_edit ORDER BY ord LOOP
    IF r.id IS NOT NULL THEN
      UPDATE kickoff_players SET name = r.name, roll_number = r.roll, role_type = r.role_type WHERE id = r.id;
    ELSE
      INSERT INTO kickoff_players (team_id, name, roll_number, role_type, jersey_number)
      SELECT p_team_id, r.name, r.roll, r.role_type, min(n)
      FROM generate_series(1, 20) n
      WHERE NOT EXISTS (SELECT 1 FROM kickoff_players p WHERE p.team_id = p_team_id AND p.jersey_number = n);
    END IF;
    IF r.vice THEN
      v_vice := r.name;
    END IF;
  END LOOP;

  UPDATE kickoff_teams SET vice_captain_name = v_vice WHERE id = p_team_id;

  -- A playing 7 already sent for a coming match must be picked again if someone in it has left.
  DELETE FROM kickoff_match_squads s
  WHERE s.team_id = p_team_id
    AND EXISTS (SELECT 1 FROM unnest(s.player_ids) x WHERE NOT EXISTS (SELECT 1 FROM kickoff_players p WHERE p.id = x AND p.team_id = p_team_id));
END;
$$;
REVOKE ALL ON FUNCTION public.save_my_kickoff_squad(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_my_kickoff_squad(uuid, jsonb) TO authenticated;

UPDATE public.kickoff_teams SET squad_edit_open = true WHERE lower(btrim(name)) = 'phantom fc';

-- Report only: should say "on".
SELECT 'Phantom FC can change its squad' AS item,
       CASE WHEN NOT EXISTS (SELECT 1 FROM kickoff_teams WHERE squad_edit_open AND lower(btrim(name)) = 'phantom fc') THEN 'CHECK: team not found'
            WHEN NOT EXISTS (SELECT 1 FROM kickoff_teams t JOIN form_responses r ON r.id = t.form_response_id
                             WHERE t.squad_edit_open AND lower(btrim(t.name)) = 'phantom fc' AND r.user_id IS NOT NULL) THEN 'CHECK: registration has no login'
            ELSE 'on' END AS result;
