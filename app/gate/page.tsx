import type { Metadata } from 'next';
import Celebrations from '@/components/dashboard/Celebrations';
import { display } from '@/components/landing/fonts';
import Later from '@/components/landing/Later';
import SiteFooter from '@/components/landing/SiteFooter';
import SiteHeader from '@/components/landing/SiteHeader';
import '../landing.css';

export const metadata: Metadata = { title: 'GATE practice | AIChE and IIChE AVVU SC', description: 'Free practice questions for GATE Chemical Engineering, with worked answers and a timed test.' };

export default function Page() {
  return (
    <div className={`lp is-inner ${display.variable}`}>
      <Celebrations />
      <SiteHeader />
      <main className="lp-section is-deep">
        <h1>GATE practice</h1>
        <p className="lp-intro">For GATE Chemical Engineering. Numerical problems get new numbers every time. We wrote these questions ourselves; they are not past papers.</p>
        <Later part="gate" />
      </main>
      <SiteFooter />
    </div>
  );
}
