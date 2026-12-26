'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { readDraft, removeDraft, writeDraft } from '@/lib/drafts';

/**
 * Keeps half-written work on this device until it is sent, separately for each member.
 * keep: whether the value is worth keeping (not empty, not what is already saved).
 * active: turn off while the form is closed. onRestore gets what was written last time.
 */
export function useDraft<T>({ name, value, keep, active = true, onRestore }: {
  name: string;
  value: T;
  keep: boolean;
  active?: boolean;
  onRestore: (value: T) => void;
}) {
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const storageKey = useRef<string | null>(null);
  const latest = useRef({ value, keep, onRestore });
  latest.current = { value, keep, onRestore };

  const save = useCallback(() => {
    if (!storageKey.current) return;
    if (latest.current.keep) writeDraft(storageKey.current, latest.current.value);
    else removeDraft(storageKey.current);
  }, []);

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    void createClient().auth.getSession().then(({ data }) => {
      const userId = data.session?.user.id;
      if (stopped || !userId) return;
      const key = `${userId}:${name}`;
      const draft = readDraft<T>(key);
      if (draft) {
        // Also here, so leaving before the next drawing does not save the empty form over it.
        latest.current = { ...latest.current, value: draft.value, keep: true };
        latest.current.onRestore(draft.value);
        setRestoredAt(draft.at);
      }
      storageKey.current = key;
    }).catch(() => {});
    window.addEventListener('pagehide', save);
    return () => {
      stopped = true;
      window.removeEventListener('pagehide', save);
      save();
      storageKey.current = null;
      setRestoredAt(null);
    };
  }, [active, name, save]);

  const text = JSON.stringify(value);
  useEffect(() => {
    const timer = window.setTimeout(save, 500);
    return () => window.clearTimeout(timer);
  }, [text, keep, save]);

  /** Sent, saved or cancelled: forget the draft and stop keeping it until the form opens again. */
  const finish = useCallback(() => {
    if (storageKey.current) removeDraft(storageKey.current);
    storageKey.current = null;
    setRestoredAt(null);
  }, []);

  const hideNotice = useCallback(() => setRestoredAt(null), []);

  return { restoredAt, finish, hideNotice };
}
