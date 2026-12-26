'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { celebrate } from '@/lib/celebrate';
import { quizDay } from '@/lib/cheme-quiz';
import { sendPoints } from '@/lib/game-points';
import { climb, ladderState, openLadder, type Ladder } from '@/lib/word-ladder';

const STORAGE = 'portal-ladder:';

/** Today's ladder, kept on this device for each member and for visitors. Null until it is read. */
export function useWordLadder(): [Ladder | null, (next: Ladder) => void] {
  const [game, setGame] = useState<Ladder | null>(null);
  const owner = useRef<{ id: string; member: boolean } | null>(null);

  useEffect(() => {
    let active = true;
    const read = () => {
      if (!active || !owner.current) return;
      let saved: Ladder | null = null;
      try {
        saved = JSON.parse(localStorage.getItem(STORAGE + owner.current.id) || 'null');
      } catch {}
      const next = openLadder(saved && Array.isArray(saved.path) && saved.path.length ? saved : null, quizDay());
      // Nothing was saved for today: keep the ladder on the screen, in case storage is blocked.
      setGame((now) => (now && now.day === next.day && saved?.day !== next.day ? now : next));
    };
    void createClient().auth.getSession().then(({ data }) => {
      const id = data.session?.user.id;
      owner.current = { id: id ?? 'visitor', member: !!id };
      read();
    }).catch(() => {});
    // A new day, or steps made in another tab.
    const onShow = () => {
      if (!document.hidden) read();
    };
    document.addEventListener('visibilitychange', onShow);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onShow);
    };
  }, []);

  // Counts for the wing leaderboard. Also tried again here if it could not be sent before.
  useEffect(() => {
    if (!game || !owner.current?.member || ladderState(game) !== 'won') return;
    void sendPoints(owner.current.id, 'ladder', game.day, { day: game.day, path: game.path, hints: game.hints });
  }, [game]);

  const save = useCallback((next: Ladder) => {
    setGame(next);
    try {
      if (owner.current) localStorage.setItem(STORAGE + owner.current.id, JSON.stringify(next));
    } catch {}
  }, []);

  return [game, save];
}

export function climbAndCheer(game: Ladder, word: string, hint = false): Ladder {
  const next = climb(game, word, hint);
  if (next !== game && ladderState(next) === 'won') celebrate();
  return next;
}
