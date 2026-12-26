-- Word Ladder: its points count for the wing leaderboard too, 6 down to 1 like ChemWord.
-- Until this is applied the game works, but its points are not saved.
-- Safe to run again. Changes no points. Needs 355.

ALTER TABLE public.daily_game_points DROP CONSTRAINT IF EXISTS daily_game_points_game_check;
ALTER TABLE public.daily_game_points ADD CONSTRAINT daily_game_points_game_check CHECK (game IN ('quiz', 'chemword', 'ladder'));

-- Report only: should say "on".
SELECT 'word ladder points' AS item,
       CASE WHEN (SELECT pg_get_constraintdef(oid) FROM pg_constraint
                  WHERE conrelid = 'public.daily_game_points'::regclass AND conname = 'daily_game_points_game_check') LIKE '%ladder%' THEN 'on' ELSE 'CHECK' END AS result;
