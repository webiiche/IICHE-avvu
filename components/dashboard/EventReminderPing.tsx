'use client';

import { useEffect } from 'react';

const KEY = 'event-reminders-asked';
const EVERY = 5 * 60_000;

/** While the portal is open it asks the server, every five minutes at most, to send the event reminders that are due. */
export default function EventReminderPing() {
  useEffect(() => {
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      try {
        if (Date.now() - Number(localStorage.getItem(KEY) || 0) < EVERY) return;
        localStorage.setItem(KEY, String(Date.now()));
      } catch {
        // Without storage it is asked a little more often, which is fine.
      }
      void fetch('/api/events/reminders').catch(() => {});
    };
    const first = window.setTimeout(ask, 8_000);
    const timer = window.setInterval(ask, 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);
  return null;
}
