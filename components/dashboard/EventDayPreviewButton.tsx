'use client';

import { FlaskConical } from 'lucide-react';
import { EVENT_DAY_PREVIEW_EVENT } from '@/lib/event-day';

export default function EventDayPreviewButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(EVENT_DAY_PREVIEW_EVENT))}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-500/45 bg-slate-900/50 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800/80 transition"
    >
      <FlaskConical className="h-3.5 w-3.5 text-sky-300" strokeWidth={1.75} />
      Test event-day popup
    </button>
  );
}
