'use client';

import { useState } from 'react';
import Image from 'next/image';

/** A member's photo, or the first letters of their name when there is none or it cannot be shown. */
export default function Portrait({ name, photos, sizes }: { name: string; photos: string[]; sizes: string }) {
  // Each address is tried in a small size first, and then as the file itself: very large photos cannot always be made smaller.
  const tries = photos.flatMap((src) => (/^https:\/\/[^/]+\.supabase\.co\//.test(src) ? [{ src, whole: false }, { src, whole: true }] : [{ src, whole: true }]));
  const [at, setAt] = useState(0);
  const now = tries[at];
  // The photo can fail before the page is ready to notice, so look at it once at the start too.
  const check = (img: HTMLImageElement | null) => {
    if (img?.complete && img.currentSrc && !img.naturalWidth) setAt((n) => (n === at ? n + 1 : n));
  };
  if (now) return <Image key={at} ref={check} src={now.src} unoptimized={now.whole} alt="" fill sizes={sizes} className="lp-portrait" onError={() => setAt((n) => (n === at ? n + 1 : n))} />;
  const letters = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  return <span className="lp-initials" aria-hidden>{letters}</span>;
}
