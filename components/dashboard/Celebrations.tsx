'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { CELEBRATE_EVENT } from '@/lib/celebrate';

const PartyPoppers = dynamic(() => import('@/components/election/PartyPoppers'), { ssr: false });

export default function Celebrations() {
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    const onCelebrate = () => {
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setTurn((n) => n + 1);
    };
    window.addEventListener(CELEBRATE_EVENT, onCelebrate);
    return () => window.removeEventListener(CELEBRATE_EVENT, onCelebrate);
  }, []);

  return turn > 0 ? <PartyPoppers key={turn} /> : null;
}
