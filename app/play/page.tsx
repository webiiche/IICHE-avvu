import type { Metadata } from 'next';
import Celebrations from '@/components/dashboard/Celebrations';
import { display } from '@/components/landing/fonts';
import Later from '@/components/landing/Later';
import SiteFooter from '@/components/landing/SiteFooter';
import SiteHeader from '@/components/landing/SiteHeader';
import '../landing.css';

export const metadata: Metadata = { title: 'Games | AIChE and IIChE AVVU SC', description: 'Free chemical engineering games: ChemWord, Element Rush, Runaway and a question of the day. No login needed.' };

export default function Page() {
  return (
    <div className={`lp is-inner ${display.variable}`}>
      <Celebrations />
      <SiteHeader />
      <main className="lp-section is-deep">
        <h1>Play</h1>
        <p className="lp-intro">Four short games about chemical engineering. No login needed.</p>
        <Later part="games" />
      </main>
      <SiteFooter />
    </div>
  );
}
