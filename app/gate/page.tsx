import type { Metadata } from 'next';
import Later from '@/components/landing/Later';
import TabPage from '@/components/landing/TabPage';

export const metadata: Metadata = { title: 'GATE practice | AIChE and IIChE AVVU SC', description: 'Free practice questions for GATE Chemical Engineering, with worked answers and a timed test.' };

export default function Page() {
  return (
    <TabPage tab="gate" title="GATE practice">
      <p className="lp-intro">Free practice for GATE Chemical Engineering. Numerical problems get new numbers every time, and every answer shows the working. We wrote these questions ourselves; they are not past papers.</p>
      <Later part="gate" />
    </TabPage>
  );
}
