'use client';

import { useEffect, useState } from 'react';
import { eventEndTime } from '@/lib/portal-date';

/** "Starts in 1 day 14 hours", "On now", then "Finished" once a set end time has passed. Empty until the page has loaded, because the page itself is kept for some minutes. */
export default function StartsIn({ start, end }: { start: string; end?: string | null }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Date.parse(start) - Date.now());
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, [start]);
  if (left === null) return <>&nbsp;</>;
  if (left <= 0) return <>{end && eventEndTime(end) && Date.parse(end) < Date.now() ? 'Finished' : 'On now'}</>;
  const minutes = Math.ceil(left / 60_000);
  const parts = [[Math.floor(minutes / 1440), 'day'], [Math.floor(minutes / 60) % 24, 'hour'], [minutes % 60, 'minute']] as [number, string][];
  const words = parts.filter(([n]) => n > 0).slice(0, 2).map(([n, unit]) => `${n} ${unit}${n === 1 ? '' : 's'}`);
  return <>Starts in {words.join(' ')}</>;
}
