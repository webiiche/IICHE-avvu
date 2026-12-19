-- Smash Off: women's singles badminton tournament.
-- Public registration + live scoreboard; managers (admins / Social wing heads) run it.

CREATE TABLE IF NOT EXISTS public.smashoff_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text,
  committee_id uuid REFERENCES public.committees(id),
  status text NOT NULL DEFAULT 'pending', -- pending | approved | rejected
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.smashoff_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round integer NOT NULL DEFAULT 1,
  court text,
  scheduled_at timestamptz,
  player1_id uuid REFERENCES public.smashoff_players(id) ON DELETE CASCADE,
  player2_id uuid REFERENCES public.smashoff_players(id) ON DELETE CASCADE,
  games jsonb NOT NULL DEFAULT '[]'::jsonb, -- [[21,15],[18,21],[21,10]]
  status text NOT NULL DEFAULT 'scheduled', -- scheduled | live | completed
  winner_id uuid REFERENCES public.smashoff_players(id),
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.smashoff_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.smashoff_matches ENABLE ROW LEVEL SECURITY;

-- Who can manage Smash Off: admins/faculty, or Social wing head/co-head (same as Kickoff).
CREATE OR REPLACE FUNCTION public.smashoff_can_manage()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND (p.is_admin = TRUE OR p.is_faculty = TRUE OR p.role IN ('super_admin', 'secretary'))
  )
  OR EXISTS (
    SELECT 1
    FROM committee_members cm
    JOIN committees c ON c.id = cm.committee_id
    WHERE cm.user_id = auth.uid()
      AND lower(c.name) LIKE '%social%'
      AND cm.position IN ('head', 'co_head')
  );
$$;

GRANT EXECUTE ON FUNCTION public.smashoff_can_manage() TO anon, authenticated;

-- ---------- Players ----------
DROP POLICY IF EXISTS "smashoff_players_select" ON public.smashoff_players;
CREATE POLICY "smashoff_players_select"
  ON public.smashoff_players FOR SELECT
  USING (true);

-- Anyone (including guests) can register; only managers can create non-pending rows.
DROP POLICY IF EXISTS "smashoff_players_insert" ON public.smashoff_players;
CREATE POLICY "smashoff_players_insert"
  ON public.smashoff_players FOR INSERT
  WITH CHECK (status = 'pending' OR public.smashoff_can_manage());

DROP POLICY IF EXISTS "smashoff_players_update" ON public.smashoff_players;
CREATE POLICY "smashoff_players_update"
  ON public.smashoff_players FOR UPDATE
  USING (public.smashoff_can_manage())
  WITH CHECK (public.smashoff_can_manage());

DROP POLICY IF EXISTS "smashoff_players_delete" ON public.smashoff_players;
CREATE POLICY "smashoff_players_delete"
  ON public.smashoff_players FOR DELETE
  USING (public.smashoff_can_manage());

-- ---------- Matches ----------
DROP POLICY IF EXISTS "smashoff_matches_select" ON public.smashoff_matches;
CREATE POLICY "smashoff_matches_select"
  ON public.smashoff_matches FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "smashoff_matches_insert" ON public.smashoff_matches;
CREATE POLICY "smashoff_matches_insert"
  ON public.smashoff_matches FOR INSERT
  WITH CHECK (public.smashoff_can_manage());

DROP POLICY IF EXISTS "smashoff_matches_update" ON public.smashoff_matches;
CREATE POLICY "smashoff_matches_update"
  ON public.smashoff_matches FOR UPDATE
  USING (public.smashoff_can_manage())
  WITH CHECK (public.smashoff_can_manage());

DROP POLICY IF EXISTS "smashoff_matches_delete" ON public.smashoff_matches;
CREATE POLICY "smashoff_matches_delete"
  ON public.smashoff_matches FOR DELETE
  USING (public.smashoff_can_manage());

-- Indexes
CREATE INDEX IF NOT EXISTS idx_smashoff_matches_status ON public.smashoff_matches (status);
CREATE INDEX IF NOT EXISTS idx_smashoff_matches_round ON public.smashoff_matches (round);
CREATE INDEX IF NOT EXISTS idx_smashoff_players_status ON public.smashoff_players (status);
