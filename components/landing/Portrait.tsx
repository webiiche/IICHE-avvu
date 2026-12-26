'use client';

import { useState } from 'react';
import Image from 'next/image';

/** A member's photo, or the first letters of their name when there is none or it cannot be shown. */
export default function Portrait({ name, photo, sizes }: { name: string; photo: string | null; sizes: string }) {
  const [broken, setBroken] = useState(false);
  // The photo can fail before the page is ready to notice, so look at it once at the start too.
  const check = (img: HTMLImageElement | null) => {
    if (img?.complete && img.currentSrc && !img.naturalWidth) setBroken(true);
  };
  if (photo && !broken) return <Image ref={check} src={photo} alt="" fill sizes={sizes} className="lp-portrait" onError={() => setBroken(true)} />;
  const letters = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  return <span className="lp-initials" aria-hidden>{letters}</span>;
}
