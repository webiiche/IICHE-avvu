'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';

const wait = () => <p role="status" className="lp-panel lp-wait">Loading…</p>;
const PARTS = {
  games: dynamic(() => import('@/components/landing/Games'), { ssr: false, loading: wait }),
  gate: dynamic(() => import('@/components/landing/GatePractice'), { ssr: false, loading: wait }),
};

/** Downloads the games only when someone scrolls near them, so the page opens fast. */
export default function Later({ part }: { part: keyof typeof PARTS }) {
  const [near, setNear] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNear(true);
    }, { rootMargin: '700px' });
    if (ref.current) seen.observe(ref.current);
    return () => seen.disconnect();
  }, []);
  const Part = PARTS[part];
  return <div ref={ref} className="lp-later">{near && <Part />}</div>;
}
