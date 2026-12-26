-- Wing leaderboard: points from the question of the day and ChemWord, one row for each member, day and game.
-- Members never touch the table. The portal server checks each answer and calls these functions.
-- Apply BEFORE the portal deploy that uses it. Safe to run again. Deletes nothing. Needs 349.

CREATE TABLE IF NOT EXISTS public.daily_game_points (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  day date NOT NULL,
  game text NOT NULL CHECK (game IN ('quiz', 'chemword')),
  points smallint NOT NULL CHECK (points BETWEEN 1 AND 6),
  PRIMARY KEY (user_id, day, game)
);
CREATE INDEX IF NOT EXISTS idx_daily_game_points_day ON public.daily_game_points(day);

ALTER TABLE public.daily_game_points ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.daily_game_points FROM PUBLIC, anon, authenticated;

-- The first result of the day counts. Not for the demo, hiring-only or unapproved logins.
CREATE OR REPLACE FUNCTION public.record_game_points(p_user uuid, p_day date, p_game text, p_points int)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  INSERT INTO daily_game_points (user_id, day, game, points)
  SELECT p_user, p_day, p_game, p_points WHERE christmas_gift_member(p_user)
  ON CONFLICT (user_id, day, game) DO NOTHING;
$$;

-- This month in India. The score is points per member, so a big wing has no head start. No member names.
CREATE OR REPLACE FUNCTION public.wing_leaderboard()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH totals AS (
    SELECT user_id, sum(points) AS points
    FROM daily_game_points
    WHERE day >= date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata')::date
    GROUP BY user_id
  ), wings AS (
    SELECT c.id, c.name, round(COALESCE(sum(t.points), 0)::numeric / count(*), 1) AS score, count(t.user_id) AS players, count(*) AS members
    FROM committees c
    JOIN (SELECT DISTINCT committee_id, user_id FROM committee_members) cm ON cm.committee_id = c.id
    LEFT JOIN totals t ON t.user_id = cm.user_id
    WHERE c.active AND christmas_gift_member(cm.user_id)
    GROUP BY c.id, c.name
  )
  SELECT COALESCE(jsonb_agg(to_jsonb(w) ORDER BY w.score DESC, w.players DESC, w.name), '[]'::jsonb) FROM wings w;
$$;

REVOKE ALL ON FUNCTION public.record_game_points(uuid, date, text, int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.wing_leaderboard() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_game_points(uuid, date, text, int) TO service_role;
GRANT EXECUTE ON FUNCTION public.wing_leaderboard() TO service_role;

NOTIFY pgrst, 'reload schema';

-- Report only: should say "on".
SELECT 'wing leaderboard: only the portal server can read or add points' AS item,
       CASE WHEN has_function_privilege('service_role', 'public.record_game_points(uuid,date,text,int)', 'EXECUTE')
             AND NOT has_function_privilege('authenticated', 'public.record_game_points(uuid,date,text,int)', 'EXECUTE')
             AND NOT has_function_privilege('anon', 'public.wing_leaderboard()', 'EXECUTE')
             AND NOT has_table_privilege('authenticated', 'public.daily_game_points', 'INSERT')
             AND (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.daily_game_points'::regclass) THEN 'on' ELSE 'CHECK' END AS result;
