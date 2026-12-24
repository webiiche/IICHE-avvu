-- Smash Off: details from the Kick-Off '26 & Smash-Off '26 proposal, and a second runner-up (three prizes).
-- Run once. Players, matches and the registration form link are not touched.

ALTER TABLE public.smashoff_settings
  ADD COLUMN IF NOT EXISTS second_runner_up_player_id uuid REFERENCES public.smashoff_players(id) ON DELETE SET NULL;

UPDATE public.smashoff_settings SET
  venue = 'Badminton Court, Arogya Sadanam',
  start_date = '2026-12-28 09:00:00+05:30',
  end_date = '2026-12-30 18:30:00+05:30',
  best_of = 5,        -- first to 3 sets
  game_points = 20,
  max_points = 30,
  description = 'Girls'' singles badminton, open to students of all departments. Organised by Aagneya Club with the IIChE AVVU Student Chapter and the Department of Chemical Engineering and Materials Science. Prizes: ₹1,000 for the winner, ₹500 for the runner-up and ₹500 for the second runner-up. Certificates will be given.'
WHERE id = 1;

SELECT 'Second runner-up' AS item,
  CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
    AND table_name = 'smashoff_settings' AND column_name = 'second_runner_up_player_id') THEN 'on' ELSE 'MISSING' END AS result
UNION ALL
SELECT 'Dates, venue and rules',
  CASE WHEN EXISTS (SELECT 1 FROM public.smashoff_settings WHERE id = 1 AND best_of = 5 AND game_points = 20
    AND venue = 'Badminton Court, Arogya Sadanam' AND start_date = '2026-12-28 09:00:00+05:30') THEN 'on' ELSE 'MISSING' END;
