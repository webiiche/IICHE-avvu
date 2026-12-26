import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import GamePlay from '@/components/games/GamePlay';
import TabPage from '@/components/landing/TabPage';
import { GAMES, gameById } from '@/lib/games';

type Props = { params: { game: string } };

export const dynamicParams = false;
export const generateStaticParams = () => GAMES.map((game) => ({ game: game.id }));

export function generateMetadata({ params }: Props): Metadata {
  const game = gameById(params.game);
  return game ? { title: `${game.name} | AIChE and IIChE AVVU SC`, description: `${game.text} Free, no login needed.` } : {};
}

export default function Page({ params }: Props) {
  const game = gameById(params.game);
  if (!game) notFound();
  return (
    <TabPage tab="games" title={game.name} low>
      <p className="lp-back"><Link href="/play" className="lp-button is-glass"><ArrowLeft aria-hidden /> All games</Link></p>
      <GamePlay id={game.id} />
    </TabPage>
  );
}
