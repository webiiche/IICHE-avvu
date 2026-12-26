'use client';

import dynamic from 'next/dynamic';
import type { GameId } from '@/lib/games';

const loading = () => <p role="status">Loading…</p>;
// Each page downloads only its own game.
const PLAY = {
  chemword: dynamic(() => import('@/components/games/ChemWord'), { ssr: false, loading }),
  ladder: dynamic(() => import('@/components/games/WordLadder'), { ssr: false, loading }),
  question: dynamic(() => import('@/components/games/Question'), { ssr: false, loading }),
  elements: dynamic(() => import('@/components/games/ElementRush'), { ssr: false, loading }),
  runaway: dynamic(() => import('@/components/games/Runaway'), { ssr: false, loading }),
};

/** Free for everyone. Only the daily points of a signed-in member are sent, for the wing leaderboard. */
export default function GamePlay({ id }: { id: GameId }) {
  const Play = PLAY[id];
  return <div className="lp-panel"><Play /></div>;
}
