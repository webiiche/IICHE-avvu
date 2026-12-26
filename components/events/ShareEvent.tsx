'use client';

import { Share2 } from 'lucide-react';
import { shareOrCopy } from '@/lib/share';

const LOOK = 'inline-flex items-center gap-2 rounded-lg border border-gray-400/50 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-indigo-500/10';

/** Opens the phone's share menu, or copies the text where there is none. The link is to the public events page. */
export default function ShareEvent({ id, title, when, location, className = LOOK }: { id: string; title: string; when: string; location?: string | null; className?: string }) {
  const share = () =>
    shareOrCopy({
      title,
      text: [title, when, location].filter(Boolean).join('\n'),
      url: `${window.location.origin}/events#event-${id}`,
    });

  return (
    <button
      type="button"
      onClick={() => void share()}
      className={className}
    >
      <Share2 className="h-4 w-4" aria-hidden /> Share
    </button>
  );
}
