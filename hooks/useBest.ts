'use client';

import { useCallback, useEffect, useState } from 'react';

/** The best score on this device. */
export function useBest(key: string): [number, (score: number) => void] {
  const [best, setBest] = useState(0);
  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem(key)) || 0);
    } catch {}
  }, [key]);
  const save = useCallback((score: number) => {
    setBest((before) => {
      if (score <= before) return before;
      try {
        localStorage.setItem(key, String(score));
      } catch {}
      return score;
    });
  }, [key]);
  return [best, save];
}
