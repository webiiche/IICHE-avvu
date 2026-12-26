import type { Metadata } from 'next';
import TabPage from '@/components/landing/TabPage';
import { loadLanding } from '@/lib/landing';

// Made once every five minutes and shared by all visitors, so the database is not asked for each of them.
export const revalidate = 300;

export const metadata: Metadata = { title: 'About us | AIChE and IIChE AVVU SC', description: 'A joint student chapter of AIChE and IIChE at Amrita Vishwa Vidyapeetham, Coimbatore.' };

export default async function AboutPage() {
  const data = await loadLanding();
  return (
    <TabPage tab="about" title="About us">
      <div className="lp-two">
        <div className="lp-intro">
          <p>We are students who want more from chemical engineering than lectures. We run talks by people from industry, hands-on workshops, plant visits, school outreach and a sports festival.</p>
          <p>The chapter belongs to two societies: the American Institute of Chemical Engineers (AIChE, founded in 1908) and the Indian Institute of Chemical Engineers (IIChE, founded in 1947).</p>
        </div>
        <dl className="lp-story">
          <div><dt>February 2023</dt><dd>The student chapter is formed.</dd></div>
          <div><dt>April 2023</dt><dd>Full activity begins, with 22 members.</dd></div>
          <div><dt>May 2023</dt><dd>First industrial visit, to Bharat Petroleum in Kochi.</dd></div>
          {data.people > 0 && <div><dt>Today</dt><dd>{data.people} people in {data.wings.length} wings run the chapter.</dd></div>}
        </dl>
      </div>
      <h2 className="lp-small-heading">Our mission</h2>
      <ul className="lp-mission">
        <li>Foster technical excellence in chemical engineering</li>
        <li>Provide networking opportunities with industry professionals</li>
        <li>Organize educational and cultural events</li>
        <li>Build a strong community of chemical engineers</li>
        <li>Promote innovation and research</li>
      </ul>
    </TabPage>
  );
}
