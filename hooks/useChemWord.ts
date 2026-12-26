'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { createClient } from '@/lib/supabase/client';
import { addGuess, letterMarks, markGuess, openGame, outcome, wordDay, wordFor, type Game, type Mark } from '@/lib/chemword';
import { celebrate } from '@/lib/celebrate';
import { isTyping } from '@/lib/new-year-theme';
import { reportGame } from '@/lib/game-points';

const STORAGE = 'portal-chemword:';

/** Today's ChemWord game, kept on this device for each member, and for visitors if they may play. Null until it is read. */
export function useChemWord(visitors = false): [Game | null, (next: Game) => void] {
  const [game, setGame] = useState<Game | null>(null);
  const userId = useRef<string | null>(null);
  const member = useRef(false);

  useEffect(() => {
    let active = true;
    const read = () => {
      if (!active || !userId.current) return;
      let saved: Game | null = null;
      try {
        saved = JSON.parse(localStorage.getItem(STORAGE + userId.current) || 'null');
      } catch {}
      const next = openGame(saved && Array.isArray(saved.guesses) ? saved : null, wordDay());
      // With storage blocked, keep the game that is on the screen.
      setGame((now) => (now && now.day === next.day && now.guesses.length > next.guesses.length ? now : next));
    };
    void createClient().auth.getSession().then(({ data }) => {
      const id = data.session?.user.id;
      if (!id && !visitors) return;
      member.current = !!id;
      userId.current = id ?? 'visitor';
      read();
    }).catch(() => {});
    // A new day, or a guess made in another tab.
    const onShow = () => {
      if (!document.hidden) read();
    };
    document.addEventListener('visibilitychange', onShow);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [visitors]);

  // Counts for the wing leaderboard. Also tried again here if it could not be sent before.
  useEffect(() => {
    if (!game || !userId.current || !member.current || outcome(game.guesses, wordFor(game.day).word) !== 'won') return;
    void reportGame(userId.current, { day: game.day, guesses: game.guesses });
  }, [game]);

  const save = useCallback((next: Game) => {
    setGame(next);
    try {
      if (userId.current) localStorage.setItem(STORAGE + userId.current, JSON.stringify(next));
    } catch {}
  }, []);

  return [game, save];
}

export const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
export const SPOKEN: Record<Mark, string> = { right: 'right place', near: 'other place', none: 'not in the word' };
/** So the colours are not the only sign. */
export const SIGN: Record<Mark, string> = { right: '✓', near: '↔', none: '' };

/** Playing ChemWord. With `within`, the real keyboard is used only while that part of the page has the focus. */
export function useChemWordPlay({ visitors = false, within }: { visitors?: boolean; within?: RefObject<HTMLElement> } = {}) {
  const [game, save] = useChemWord(visitors);
  const [typed, setTyped] = useState('');
  const [note, setNote] = useState('');

  const { word, meaning } = wordFor(game?.day ?? 0);
  const result = game ? outcome(game.guesses, word) : 'playing';
  const known = useMemo(() => letterMarks(game?.guesses ?? [], word), [game, word]);

  // A new day starts with an empty row.
  useEffect(() => {
    setTyped('');
    setNote('');
  }, [game?.day]);

  const press = useCallback((key: string) => {
    if (!game || outcome(game.guesses, word) !== 'playing') return;
    if (key === 'Enter') {
      if (typed.length < word.length) return setNote(`The word has ${word.length} letters`);
      if (game.guesses.includes(typed)) return setNote('You already tried that');
      const marks = markGuess(typed, word);
      setNote(typed === word ? '' : `${typed}: ${marks.map((mark, i) => `${typed[i]} ${SPOKEN[mark]}`).join(', ')}`);
      setTyped('');
      save(addGuess(game, typed));
      if (typed === word) celebrate();
    } else {
      setNote('');
      if (key === 'Backspace') setTyped(typed.slice(0, -1));
      else if (typed.length < word.length) setTyped(typed + key);
    }
  }, [game, save, typed, word]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping()) return;
      if (within && !within.current?.contains(document.activeElement)) return;
      const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
      if (!/^([A-Z]|Backspace|Enter)$/.test(key)) return;
      // Enter on a chosen button or link presses that instead.
      if (key === 'Enter' && document.activeElement?.closest('button, a')) return;
      e.preventDefault();
      press(key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [press, within]);

  return { game, typed, note, press, word, meaning, result, known };
}
