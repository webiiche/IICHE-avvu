-- Kick Off: read squads correctly from the registration form.
--  * "Substitute - 1" was sorted together with "Player - 3", so substitutes were listed as playing and players as subs;
--  * the vice captain was left out of the squad (and now gets a VC badge);
--  * roll numbers move out of the names, into roll_number / captain_roll, which only managers can read.
-- The rules are the same as in lib/kickoff-roster.ts.

ALTER TABLE public.kickoff_teams ADD COLUMN IF NOT EXISTS vice_captain_name text;
GRANT SELECT (vice_captain_name) ON public.kickoff_teams TO anon;

CREATE OR REPLACE FUNCTION public.kickoff_plain_name(p_name text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT btrim(regexp_replace(lower(COALESCE(p_name, '')), '[^[:alnum:]]+', ' ', 'g'));
$$;

-- "Asha R CB.EN.U4CHE24001" becomes the name and the roll number.
CREATE OR REPLACE FUNCTION public.kickoff_split_name_roll(p_answer text, OUT name text, OUT roll text)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_answer text := COALESCE(p_answer, '');
  v_hit text;
BEGIN
  v_hit := COALESCE(
    substring(v_answer FROM '(?i)\y[a-z]{2}[.\s_-]*[a-z]{2}[.\s_-]*[a-z]\d[.\s_-]*[a-z]{2,4}[.\s_-]*\d{4,6}\y'),
    substring(v_answer FROM '\S*\d{3,}\S*'));
  name := CASE WHEN v_hit IS NULL THEN v_answer ELSE replace(v_answer, v_hit, ' ') END;
  name := regexp_replace(name, '\y(roll|reg(ister|istration)?)\.?\s*(no|number)\y\.?', ' ', 'gi');
  name := regexp_replace(name, '\(\s*\)|\[\s*\]', ' ', 'g');
  name := regexp_replace(name, '^[^[:alpha:]]+', '');
  name := regexp_replace(name, '[\s,;:|/(\[–-]+$', '');
  name := regexp_replace(name, '\s+', ' ', 'g');
  IF name ~* '^(no|none|nil|na|n/a|yes)$' THEN
    name := '';
  END IF;
  roll := upper(NULLIF(regexp_replace(COALESCE(v_hit, ''), '^[^[:alnum:]]+|[^[:alnum:]]+$', '', 'g'), ''));
END;
$$;

-- As in 321, but a "Vice captain" question is never read as the captain's.
CREATE OR REPLACE FUNCTION public.kickoff_pick_response(p_responses jsonb, VARIADIC p_patterns text[])
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  pat text;
  hit text;
BEGIN
  IF p_responses IS NULL OR jsonb_typeof(p_responses) <> 'object' THEN
    RETURN '';
  END IF;
  FOREACH pat IN ARRAY p_patterns LOOP
    SELECT btrim(e.value) INTO hit
    FROM jsonb_each_text(p_responses) e
    WHERE e.key !~ '^_'
      AND e.key !~* '(vice[\s-]*captain|\yvc\y)'
      AND e.value IS NOT NULL
      AND btrim(e.value) <> ''
      AND lower(btrim(e.key)) ~ pat
    ORDER BY e.key
    LIMIT 1;
    IF hit IS NOT NULL THEN
      RETURN hit;
    END IF;
  END LOOP;
  RETURN '';
END;
$$;

CREATE OR REPLACE FUNCTION public.kickoff_captain(p_responses jsonb, OUT name text, OUT roll text)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
BEGIN
  SELECT s.name, s.roll INTO name, roll
  FROM kickoff_split_name_roll(kickoff_pick_response(p_responses,
    'captain.*name', 'captain', '^name$', 'full\s*name', 'your\s*name', 'leader')) s;
  IF roll IS NULL THEN
    SELECT s.roll INTO roll
    FROM kickoff_split_name_roll(kickoff_pick_response(p_responses, 'captain.*(roll|reg)', '^(roll|reg)')) s;
  END IF;
END;
$$;

-- The answer is a name, or points to another question such as "Player 3".
CREATE OR REPLACE FUNCTION public.kickoff_vice_captain(p_responses jsonb, OUT name text, OUT roll text)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_answer text;
  v_pointed text;
BEGIN
  IF jsonb_typeof(p_responses) = 'object' THEN
    SELECT e.value INTO v_answer
    FROM jsonb_each_text(p_responses) e
    WHERE e.key !~ '^_'
      AND btrim(COALESCE(e.value, '')) <> ''
      AND e.key ~* '(vice[\s-]*captain|\yvc\y)'
      AND e.key !~* '(mail|phone|mob|contact|whats|password|payment)'
      AND (e.key ~* 'name' OR e.key !~* '(roll|reg)')
    ORDER BY (e.key ~* 'name') DESC, e.key
    LIMIT 1;
    IF kickoff_plain_name(v_answer) <> '' THEN
      SELECT e.value INTO v_pointed
      FROM jsonb_each_text(p_responses) e
      WHERE e.key !~ '^_'
        AND e.key !~* '(vice[\s-]*captain|\yvc\y)'
        AND btrim(COALESCE(e.value, '')) <> ''
        AND starts_with(kickoff_plain_name(e.key) || ' ', kickoff_plain_name(v_answer) || ' ')
      ORDER BY e.key
      LIMIT 1;
    END IF;
  END IF;
  SELECT s.name, s.roll INTO name, roll FROM kickoff_split_name_roll(COALESCE(v_pointed, v_answer)) s;
END;
$$;

-- Captain, vice captain, the other players, then the substitutes: at most 7 playing and 10 in all.
CREATE OR REPLACE FUNCTION public.kickoff_squad(p_responses jsonb)
RETURNS TABLE (pos int, name text, roll text, role_type text)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  r record;
  v_names text[] := '{}';
  v_rolls text[] := '{}';
  v_starters int := 0;
BEGIN
  pos := 0;
  IF p_responses IS NULL OR jsonb_typeof(p_responses) <> 'object' THEN
    RETURN;
  END IF;
  FOR r IN
    WITH src AS (
      SELECT e.key, e.value, e.key ~* '(\ysubs?\y|substitut)' AS is_sub,
             COALESCE(substring(e.key FROM '\d+')::numeric, 0) AS n
      FROM jsonb_each_text(p_responses) e
      WHERE e.key !~ '^_'
        AND btrim(COALESCE(e.value, '')) <> ''
        AND e.key ~* '(player|roster|squad|member|team\s*-?mate|\ysubs?\y|substitut)'
        AND e.key !~* '((team|squad)\s*name|captain|\yvc\y|mail|phone|mob|contact|whats|password|payment)'
    ), people AS (
      SELECT 0 AS kind, 0::numeric AS n, '' AS key, 0::bigint AS ord, c.name, c.roll, false AS is_sub FROM kickoff_captain(p_responses) c
      UNION ALL
      SELECT 1, 0, '', 0, v.name, v.roll, false FROM kickoff_vice_captain(p_responses) v
      UNION ALL
      SELECT CASE WHEN s.is_sub THEN 3 ELSE 2 END, s.n, s.key, t.ord, x.name, x.roll, s.is_sub
      FROM src s
      CROSS JOIN LATERAL regexp_split_to_table(s.value,
        -- "Player - 3" asks for one person; "Players" asks for a list.
        CASE WHEN s.key ~* '(player|mate|member|sub|substitute)[^[:alnum:]]*\d' THEN '$^' ELSE '[\n,;]+' END
      ) WITH ORDINALITY AS t(part, ord)
      CROSS JOIN LATERAL kickoff_split_name_roll(t.part) x
    )
    SELECT * FROM people p WHERE COALESCE(p.name, '') <> '' ORDER BY p.kind, p.n, p.key, p.ord
  LOOP
    EXIT WHEN pos >= 10;
    CONTINUE WHEN EXISTS (
      SELECT 1 FROM unnest(v_names, v_rolls) AS u(nm, rl)
      WHERE u.nm = kickoff_plain_name(r.name) AND (u.rl IS NULL OR r.roll IS NULL OR u.rl = r.roll));
    pos := pos + 1;
    name := r.name;
    roll := r.roll;
    role_type := CASE WHEN r.is_sub OR v_starters >= 7 THEN 'sub' ELSE 'starter' END;
    IF role_type = 'starter' THEN
      v_starters := v_starters + 1;
    END IF;
    v_names := v_names || kickoff_plain_name(r.name);
    v_rolls := v_rolls || r.roll;
    RETURN NEXT;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.kickoff_create_team_from_response(p_response_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_resp jsonb;
  v_form uuid;
  v_payment uuid;
  v_team_id uuid;
  v_captain record;
  v_name text;
BEGIN
  SELECT responses, form_id INTO v_resp, v_form FROM form_responses WHERE id = p_response_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Only paid registrations become teams (free forms have no fee to pay).
  IF public.form_fee_paise(v_form) > 0 THEN
    BEGIN
      v_payment := (v_resp -> '__payment' ->> 'id')::uuid;
    EXCEPTION WHEN others THEN
      v_payment := NULL;
    END;
    IF v_payment IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.form_payments p
      WHERE p.id = v_payment AND p.form_id = v_form AND p.status = 'paid'
    ) THEN
      RETURN NULL;
    END IF;
  END IF;

  SELECT id INTO v_team_id FROM kickoff_teams WHERE form_response_id = p_response_id;
  IF v_team_id IS NOT NULL THEN
    RETURN v_team_id;
  END IF;

  SELECT * INTO v_captain FROM kickoff_captain(v_resp);
  v_name := kickoff_pick_response(v_resp, 'team\s*name', 'squad\s*name', '^team$');
  IF v_name = '' THEN
    v_name := CASE WHEN COALESCE(v_captain.name, '') <> '' THEN v_captain.name || '''s Team' ELSE 'Registered Team' END;
  END IF;
  -- Team names are unique.
  IF EXISTS (SELECT 1 FROM kickoff_teams WHERE lower(name) = lower(v_name)) THEN
    v_name := v_name || ' (' || left(p_response_id::text, 4) || ')';
  END IF;

  INSERT INTO kickoff_teams (name, captain_name, captain_email, captain_roll, vice_captain_name, form_response_id, approved)
  VALUES (
    v_name,
    NULLIF(v_captain.name, ''),
    NULLIF(kickoff_pick_response(v_resp, 'e-?mail', 'mail'), ''),
    v_captain.roll,
    (SELECT NULLIF(v.name, '') FROM kickoff_vice_captain(v_resp) v),
    p_response_id,
    true
  )
  RETURNING id INTO v_team_id;

  INSERT INTO kickoff_players (team_id, name, roll_number, jersey_number, role_type)
  SELECT v_team_id, s.name, s.roll, s.pos, s.role_type FROM kickoff_squad(v_resp) s;
  RETURN v_team_id;
END;
$$;
REVOKE ALL ON FUNCTION public.kickoff_create_team_from_response(uuid) FROM PUBLIC, anon, authenticated;

-- Teams an organiser converts from the portal get their vice captain too.
CREATE OR REPLACE FUNCTION public.kickoff_teams_set_vice_captain()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.vice_captain_name IS NULL AND NEW.form_response_id IS NOT NULL THEN
    SELECT NULLIF(v.name, '') INTO NEW.vice_captain_name
    FROM form_responses fr CROSS JOIN LATERAL kickoff_vice_captain(fr.responses) v
    WHERE fr.id = NEW.form_response_id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.kickoff_teams_set_vice_captain() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS kickoff_teams_set_vice_captain ON public.kickoff_teams;
CREATE TRIGGER kickoff_teams_set_vice_captain
  BEFORE INSERT ON public.kickoff_teams
  FOR EACH ROW EXECUTE FUNCTION public.kickoff_teams_set_vice_captain();

-- Answers of waiting registrations go to the public site without roll numbers.
CREATE OR REPLACE FUNCTION public.kickoff_public_answer(p_label text, p_value jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE WHEN p_label ~* '(roll|reg)' AND jsonb_typeof(p_value) = 'string'
              THEN to_jsonb((SELECT s.name FROM kickoff_split_name_roll(p_value #>> '{}') s))
              ELSE p_value END;
$$;

-- Three small changes to the public function already in the database, leaving the rest as it is:
-- it sends the vice captain, keeps "Name and Roll no" questions, and leaves out "Mob - No" questions.
DO $do$
DECLARE
  v_def text := pg_get_functiondef('public.get_kickoff_public_bundle()'::regprocedure);
  v_change text[];
BEGIN
  IF position('vice_captain_name' IN v_def) = 0 THEN
    FOREACH v_change SLICE 1 IN ARRAY ARRAY[
      [$a$'captain_name', t.captain_name,$a$, $a$'captain_name', t.captain_name, 'vice_captain_name', t.vice_captain_name,$a$],
      [$a$'value', x.value)$a$, $a$'value', public.kickoff_public_answer(x.label, x.value))$a$],
      [$a$x.label !~* '(mail|phone|mobile|$a$, $a$regexp_replace(x.label, 'name.*(roll|reg).*$', 'name', 'i') !~* '(mail|phone|mob|$a$]
    ] LOOP
      IF position(v_change[1] IN v_def) = 0 THEN
        RAISE EXCEPTION 'get_kickoff_public_bundle() is not the expected version (%). Nothing was changed.', v_change[1];
      END IF;
      v_def := replace(v_def, v_change[1], v_change[2]);
    END LOOP;
    EXECUTE v_def;
  END IF;
END;
$do$;

-- Correct the teams already registered. Players keep their ids, so squads, goals and line-ups stay linked,
-- and nobody is removed. A team that is already correct is left alone.
DO $do$
DECLARE
  t record;
  s record;
  v_player uuid;
BEGIN
  FOR t IN
    SELECT k.id, fr.responses, c.name AS captain, c.roll AS captain_roll, v.name AS vice
    FROM kickoff_teams k
    JOIN form_responses fr ON fr.id = k.form_response_id
    CROSS JOIN LATERAL kickoff_captain(fr.responses) c
    CROSS JOIN LATERAL kickoff_vice_captain(fr.responses) v
    WHERE (k.vice_captain_name IS NULL AND COALESCE(v.name, '') <> '')
       OR (SELECT x.roll FROM kickoff_split_name_roll(k.captain_name) x) IS NOT NULL
  LOOP
    UPDATE kickoff_teams k
    SET captain_name = COALESCE(NULLIF(t.captain, ''), k.captain_name),
        captain_roll = COALESCE(t.captain_roll, k.captain_roll),
        vice_captain_name = COALESCE(NULLIF(t.vice, ''), k.vice_captain_name)
    WHERE k.id = t.id;

    FOR s IN SELECT * FROM kickoff_squad(t.responses) LOOP
      SELECT p.id INTO v_player
      FROM kickoff_players p CROSS JOIN LATERAL kickoff_split_name_roll(p.name) x
      WHERE p.team_id = t.id
        AND kickoff_plain_name(x.name) = kickoff_plain_name(s.name)
        AND (COALESCE(x.roll, p.roll_number) IS NULL OR s.roll IS NULL OR COALESCE(x.roll, p.roll_number) = s.roll)
      LIMIT 1;
      IF FOUND THEN
        UPDATE kickoff_players
        SET name = s.name, roll_number = COALESCE(s.roll, roll_number), jersey_number = s.pos, role_type = s.role_type
        WHERE id = v_player;
      ELSIF (SELECT count(*) FROM kickoff_players p WHERE p.team_id = t.id) < 10 THEN
        INSERT INTO kickoff_players (team_id, name, roll_number, jersey_number, role_type)
        VALUES (t.id, s.name, s.roll, s.pos, s.role_type);
      END IF;
    END LOOP;
  END LOOP;
END;
$do$;
