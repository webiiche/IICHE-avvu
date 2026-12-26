import PageHeader from '@/components/PageHeader';
import WingLeaderboard from '@/components/dashboard/WingLeaderboard';
import GameList from '@/components/games/GameList';
import { display } from '@/components/landing/fonts';
import '@/app/landing.css';

export default function GamesPage() {
  return (
    <div className="min-h-screen bg-mesh">
      <PageHeader title="Games" gradientTitle />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-6">
        <div className={`lp is-portal ${display.variable}`}><GameList base="/dashboard/games" /></div>
        <div className="mt-6 max-w-2xl"><WingLeaderboard /></div>
      </main>
    </div>
  );
}
