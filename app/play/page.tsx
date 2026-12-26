import type { Metadata } from 'next';
import GameList from '@/components/games/GameList';
import TabPage from '@/components/landing/TabPage';

export const metadata: Metadata = { title: 'Games | AIChE and IIChE AVVU SC', description: 'Free games: ChemWord, Word Ladder, Element Rush, Runaway and a question of the day. No login needed.' };

export default function Page() {
  return (
    <TabPage tab="games" title="Play">
      <p className="lp-intro">Pick a game. No login needed.</p>
      <GameList base="/play" />
    </TabPage>
  );
}
