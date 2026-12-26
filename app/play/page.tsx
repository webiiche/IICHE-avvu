import type { Metadata } from 'next';
import Later from '@/components/landing/Later';
import TabPage from '@/components/landing/TabPage';

export const metadata: Metadata = { title: 'Games | AIChE and IIChE AVVU SC', description: 'Free chemical engineering games: ChemWord, Element Rush, Runaway and a question of the day. No login needed.' };

export default function Page() {
  return (
    <TabPage tab="games" title="Play">
      <p className="lp-intro">Four short games about chemical engineering. No login needed.</p>
      <Later part="games" />
    </TabPage>
  );
}
