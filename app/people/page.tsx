import type { Metadata } from 'next';
import Portrait from '@/components/landing/Portrait';
import TabPage from '@/components/landing/TabPage';
import Wings from '@/components/landing/Wings';
import { loadLanding } from '@/lib/landing';

// Made once every five minutes and shared by all visitors, so the database is not asked for each of them.
export const revalidate = 300;

export const metadata: Metadata = { title: 'People | AIChE and IIChE AVVU SC', description: 'The office bearers and wings that run our student chapter.' };

export default async function PeoplePage() {
  const data = await loadLanding();
  return (
    <TabPage tab="people" title="The people">
      {data.office.length > 0 && (
        <>
          <h2 className="lp-small-heading">Office bearers</h2>
          <ul className="lp-office">
            {data.office.map((person) => (
              <li key={person.id}>
                <span className="lp-office-photo"><Portrait name={person.name} photos={person.photos} sizes="(max-width: 700px) 50vw, 290px" /></span>
                <strong>{person.name}</strong>
                <span>{person.role}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {data.wings.length > 0 && (
        <>
          <h2 className="lp-small-heading">Our wings, as elements</h2>
          <Wings wings={data.wings} />
        </>
      )}
      {!data.office.length && !data.wings.length && <p className="lp-intro">Members will be added soon.</p>}
    </TabPage>
  );
}
