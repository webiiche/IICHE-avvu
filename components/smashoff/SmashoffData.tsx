'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { SmashoffBundle, SmashoffMatch } from '@/lib/smashoff';

type SmashoffState = {
  bundle: SmashoffBundle | null;
  failed: boolean;
  /** Database clock minus this device's clock, so countdowns match on every screen. */
  clockOffset: number;
  refresh: () => Promise<void>;
  /** Shows a match exactly as the database returned it, without waiting for the next refresh. */
  applyMatch: (match: Partial<SmashoffMatch> & { id: string }) => void;
};

const SmashoffContext = createContext<SmashoffState | null>(null);

/** Loads the public tournament data once for all Smash Off pages and keeps it fresh (faster while a match is live). */
export function SmashoffProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [bundle, setBundle] = useState<SmashoffBundle | null>(null);
  const [failed, setFailed] = useState(false);
  const [clockOffset, setClockOffset] = useState(0);
  const version = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++version.current;
    const { data, error } = await supabase.rpc('get_smashoff_public_bundle');
    // A point saved meanwhile is newer than this answer.
    if (mine !== version.current) return;
    if (error || !data) {
      setFailed(true);
      return;
    }
    const next = data as SmashoffBundle;
    setFailed(false);
    setClockOffset(new Date(next.server_time).getTime() - Date.now());
    setBundle(next);
  }, [supabase]);

  const applyMatch = useCallback((match: Partial<SmashoffMatch> & { id: string }) => {
    version.current += 1;
    setBundle((prev) => prev && { ...prev, matches: prev.matches.map((m) => (m.id === match.id ? { ...m, ...match } : m)) });
  }, []);

  const live = !!bundle?.matches.some((m) => m.status === 'live');
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    const update = () => {
      if (!document.hidden) void refresh();
    };
    const id = window.setInterval(update, live ? 5000 : 20000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', update);
    };
  }, [live, refresh]);

  const value = useMemo(
    () => ({ bundle, failed, clockOffset, refresh, applyMatch }),
    [bundle, failed, clockOffset, refresh, applyMatch],
  );
  return <SmashoffContext.Provider value={value}>{children}</SmashoffContext.Provider>;
}

export function useSmashoff(): SmashoffState {
  const value = useContext(SmashoffContext);
  if (!value) throw new Error('useSmashoff must be used inside SmashoffProvider');
  return value;
}

/** Current time by the database clock, ticking every second only while it is needed. */
export function useServerNow(active: boolean): number {
  const { clockOffset } = useSmashoff();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now + clockOffset;
}
