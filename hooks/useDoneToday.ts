'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { quizDay } from '@/lib/cheme-quiz';
import { outcome, wordFor } from '@/lib/chemword';
import type { GameId } from '@/lib/games';
import { ladderState } from '@/lib/word-ladder';

/** The daily games that are finished on this device today. */
export function useDoneToday(): GameId[] {
  const [done, setDone] = useState<GameId[]>([]);
  useEffect(() => {
    let active = true;
    let owner = '';
    const look = () => {
      if (!active || !owner || document.hidden) return;
      const day = quizDay();
      const read = (key: string) => {
        try {
          const saved = JSON.parse(localStorage.getItem(`${key}:${owner}`) || 'null');
          return saved?.day === day ? saved : null;
        } catch {
          return null;
        }
      };
      const word = read('portal-chemword');
      const ladder = read('portal-ladder');
      const list: GameId[] = [];
      if (Array.isArray(word?.guesses) && outcome(word.guesses, wordFor(day).word) !== 'playing') list.push('chemword');
      if (Array.isArray(ladder?.path) && ladderState(ladder) !== 'playing') list.push('ladder');
      if (read('portal-daily-question')) list.push('question');
      setDone(list);
    };
    void createClient().auth.getSession().then(({ data }) => {
      owner = data.session?.user.id ?? 'visitor';
      look();
    }).catch(() => {});
    document.addEventListener('visibilitychange', look);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', look);
    };
  }, []);
  return done;
}
