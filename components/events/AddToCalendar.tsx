'use client';

import { useEffect, useRef, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { calendarFile, googleCalendarUrl, isOver, type CalendarEntry } from '@/lib/calendar-link';

/** Puts an event or meeting in the member's own calendar. Shows nothing once it is over. path: the page to link to. */
export default function AddToCalendar({ entry, path }: { entry: CalendarEntry; path: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPress = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPress);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (isOver(entry)) return null;

  const full = () => ({ ...entry, url: `${window.location.origin}${path}` });

  const download = () => {
    const link = document.createElement('a');
    const address = URL.createObjectURL(new Blob([calendarFile(full())], { type: 'text/calendar;charset=utf-8' }));
    link.href = address;
    link.download = `${entry.title.replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 60) || 'event'}.ics`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(address), 10_000);
    setOpen(false);
  };

  const itemClass = 'block w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-gray-800 hover:bg-indigo-500/15';

  return (
    <div ref={box} className="relative inline-block">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-2 rounded-lg border border-gray-400/50 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-indigo-500/10"
      >
        <CalendarPlus className="h-4 w-4" aria-hidden /> Add to calendar
      </button>
      {open && (
        <div className="premium-panel absolute left-0 top-full z-30 mt-1 w-56 rounded-xl p-1">
          <a href={googleCalendarUrl(full())} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className={itemClass}>
            Google Calendar
          </a>
          <button type="button" onClick={download} className={itemClass}>Apple or Outlook calendar</button>
        </div>
      )}
    </div>
  );
}
