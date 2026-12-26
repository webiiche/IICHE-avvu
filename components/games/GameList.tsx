'use client';

import Link from 'next/link';
import { useDoneToday } from '@/hooks/useDoneToday';
import { GAMES, type GameId } from '@/lib/games';

const tiles = (word: string, marks: string) => (
  <span className="lp-game-tiles">{Array.from(word, (letter, i) => <b key={i} className={marks[i] === 'r' ? 'is-right' : marks[i] === 'n' ? 'is-near' : ''}>{letter}</b>)}</span>
);
/** A small piece of each game, as its picture. */
const PICTURES: Record<GameId, JSX.Element> = {
  chemword: tiles('CHEM', 'rnxr'),
  ladder: <>{tiles('LEAD', 'xxxr')}{tiles('LOAD', 'xrxr')}{tiles('GOLD', 'rrrr')}</>,
  question: <span className="lp-game-sign">?</span>,
};

/** All the games. Choosing one opens its page. */
export default function GameList({ base }: { base: '/play' | '/dashboard/games' }) {
  const done = useDoneToday();
  return (
    <ul className="lp-game-list">
      {GAMES.map((game) => (
        <li key={game.id}>
          <Link href={`${base}/${game.id}`} className={`lp-game is-${game.id}`}>
            <span className="lp-game-picture" aria-hidden>{PICTURES[game.id]}</span>
            <h2>{game.name}</h2>
            <p>{game.text}</p>
            <p className="lp-game-when">{done.includes(game.id) ? '✓ Done for today' : 'New every day'}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
