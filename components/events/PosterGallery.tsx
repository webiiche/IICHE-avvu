'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** All posters of an event: one picture as it is, more of them side by side to swipe or click through. */
export default function PosterGallery({ posters, alt, className = '', sizes }: {
  posters: string[];
  alt: string;
  className?: string;
  /** Set to fill the frame around it with small, optimised pictures (the website). */
  sizes?: string;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(0);
  const picture = (src: string, i: number) => {
    const text = posters.length > 1 ? `${alt}, ${i + 1} of ${posters.length}` : alt;
    return sizes ? <Image src={src} alt={text} fill sizes={sizes} /> : <img src={src} alt={text} className={className} />;
  };
  if (posters.length < 2) return posters[0] ? picture(posters[0], 0) : null;

  const index = Math.min(now, posters.length - 1);
  function go(to: number) {
    const box = rail.current;
    if (!box) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ left: to * box.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  }

  return (
    <div className="posters" role="group" aria-label={`${posters.length} posters`}>
      <div ref={rail} className="posters-rail" tabIndex={0} onScroll={(e) => setNow(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {posters.map((src, i) => <div key={src}>{picture(src, i)}</div>)}
      </div>
      <button type="button" className="posters-go" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous poster"><ChevronLeft className="h-5 w-5" /></button>
      <button type="button" className="posters-go" onClick={() => go(index + 1)} disabled={index === posters.length - 1} aria-label="Next poster"><ChevronRight className="h-5 w-5" /></button>
      <span className="posters-count" aria-live="polite">{index + 1} / {posters.length}</span>
    </div>
  );
}
