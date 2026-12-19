-- Smash Off settings (registration open/close) + helpers used by the draw.

CREATE TABLE IF NOT EXISTS public.smashoff_settings (
  id integer PRIMARY KEY DEFAULT 1,
  registration_open boolean NOT NULL DEFAULT true,
  updated_at timestamptz DEFAULT now()
);

INSERT INTO public.smashoff_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.smashoff_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "smashoff_settings_select" ON public.smashoff_settings;
CREATE POLICY "smashoff_settings_select"
  ON public.smashoff_settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "smashoff_settings_insert" ON public.smashoff_settings;
CREATE POLICY "smashoff_settings_insert"
  ON public.smashoff_settings FOR INSERT
  WITH CHECK (public.smashoff_can_manage());

DROP POLICY IF EXISTS "smashoff_settings_update" ON public.smashoff_settings;
CREATE POLICY "smashoff_settings_update"
  ON public.smashoff_settings FOR UPDATE
  USING (public.smashoff_can_manage())
  WITH CHECK (public.smashoff_can_manage());
