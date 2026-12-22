'use client';

import { useEffect, useState } from 'react';
import { CHAPTER_NAME, chapterHeaderName } from '@/lib/chapter';
import { loadPortalShell } from '@/lib/portal-shell';

const SOCIETY_KEY = 'portal-chapter-society';

function nameFromCache() {
  if (typeof window === 'undefined') return CHAPTER_NAME;
  try {
    const saved = sessionStorage.getItem(SOCIETY_KEY);
    if (saved === 'aiche' || saved === 'iiche') return chapterHeaderName(saved);
  } catch {
    // ignore
  }
  return CHAPTER_NAME;
}

/** Signed-in AIChE members see AIChE AVVU SC. IIChE members see IIChE AVVU SC. */
export function usePortalName() {
  const [name, setName] = useState(CHAPTER_NAME);

  useEffect(() => {
    setName(nameFromCache());
    let cancelled = false;
    void loadPortalShell().then((shell) => {
      if (!shell || cancelled) return;
      const society = String(shell.profile?.society || '').toLowerCase() === 'aiche' ? 'aiche' : 'iiche';
      try {
        sessionStorage.setItem(SOCIETY_KEY, society);
      } catch {
        // ignore
      }
      const next = chapterHeaderName(society);
      setName(next);
      if (typeof document !== 'undefined') document.title = next;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return name;
}

export default function PortalName({ className }: { className?: string }) {
  const name = usePortalName();
  return <span className={className}>{name}</span>;
}
