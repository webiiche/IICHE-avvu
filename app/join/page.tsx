import type { Metadata } from 'next';
import Link from 'next/link';
import { EMAIL } from '@/components/landing/SiteFooter';
import TabPage from '@/components/landing/TabPage';
import { loadLanding } from '@/lib/landing';

// Made once every five minutes and shared by all visitors, so the database is not asked for each of them.
export const revalidate = 300;

export const metadata: Metadata = { title: 'Join us | AIChE and IIChE AVVU SC', description: 'Become a member, speak at an event or work with our student chapter.' };

export default async function JoinPage() {
  const data = await loadLanding();
  return (
    <TabPage tab="join" title="Join us">
      <div className="lp-intro">
        {data.forms.length > 0 ? (
          <>
            <p>These forms are open now:</p>
            <div className="lp-actions">{data.forms.map((form) => <Link key={form.id} href={`/forms/${form.id}`} className="lp-button is-light">{form.title}</Link>)}</div>
          </>
        ) : (
          <p>Want to be a member, speak at an event or work with us? Write to us and tell us about yourself.</p>
        )}
        <div className="lp-actions"><a href={`mailto:${EMAIL}`} className={`lp-button ${data.forms.length ? 'is-glass' : 'is-light'}`}>Email us</a><a href="https://instagram.com/iiche_avvu" target="_blank" rel="noreferrer" className="lp-button is-glass">Instagram</a></div>
      </div>
    </TabPage>
  );
}
