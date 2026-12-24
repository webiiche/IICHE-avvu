import type { Metadata } from 'next';
import { Oswald } from 'next/font/google';
import { SmashoffProvider } from '@/components/smashoff/SmashoffData';
import SmashoffShell from '@/components/smashoff/SmashoffShell';
import './smashoff.css';

const oswald = Oswald({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-smash' });

export const metadata: Metadata = {
  title: 'Smash Off · AIChE & IIChE AVVU SC',
  description: 'Badminton tournament: live scores, fixtures, points table and registration.',
};

export default function SmashoffLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={oswald.variable}>
      <SmashoffProvider>
        <SmashoffShell>{children}</SmashoffShell>
      </SmashoffProvider>
    </div>
  );
}
