import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import GamePlay from '@/components/games/GamePlay';
import { display } from '@/components/landing/fonts';
import { gameById } from '@/lib/games';
import '@/app/landing.css';

export default function GamePage({ params }: { params: { game: string } }) {
  const game = gameById(params.game);
  if (!game) notFound();
  return (
    <div className="min-h-screen bg-mesh">
      <PageHeader title={game.name} gradientTitle />
      <main className="mx-auto max-w-6xl px-2 pb-24 pt-4 sm:px-4">
        <div className={`lp is-portal ${display.variable}`}>
          <p className="lp-back"><Link href="/dashboard/games" className="lp-button"><ArrowLeft aria-hidden /> All games</Link></p>
          <GamePlay id={game.id} />
        </div>
      </main>
    </div>
  );
}
