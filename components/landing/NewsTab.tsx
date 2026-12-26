import Link from 'next/link';
import TabPage from '@/components/landing/TabPage';
import { APPLY_SITES, NEWS_TOPICS, type NewsTopic } from '@/lib/news';
import { loadNews } from '@/lib/news-feeds';
import { formatPortalDate } from '@/lib/portal-date';

/** Industry is the page of the tab itself. */
export const newsHref = (topic: NewsTopic) => (topic === 'industry' ? '/news' : `/news/${topic}`);

/** One topic on the public website. Posts of the chapter stay in the portal, for members. */
export default async function NewsTab({ topic }: { topic: NewsTopic }) {
  const { items, failed } = await loadNews(topic);
  // An error keeps the last good page. While the site is being built there is none yet.
  if (failed && process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build') {
    throw new Error(`The ${topic} news could not be loaded`);
  }
  const { title, intro } = NEWS_TOPICS.find((entry) => entry.id === topic)!;
  const papers = topic === 'department';

  return (
    <TabPage tab="news" title={topic === 'industry' ? 'News' : title} low>
      <nav aria-label="News topics" className="lp-topics">
        {NEWS_TOPICS.map((entry) => (
          <Link key={entry.id} href={newsHref(entry.id)} aria-current={entry.id === topic ? 'page' : undefined} className={`lp-button ${entry.id === topic ? 'is-light' : 'is-glass'}`}>
            {entry.title}
          </Link>
        ))}
      </nav>
      <p className="lp-intro">{papers ? 'Papers from the Department of Chemical Engineering and Materials Science, Coimbatore.' : intro}</p>
      {topic === 'internships' && (
        <ul className="lp-news is-sites" aria-label="Where to apply">
          {APPLY_SITES.map((site) => (
            <li key={site.href}>
              <a href={site.href} target="_blank" rel="noopener noreferrer"><h2>{site.name}</h2><p>{site.about}</p></a>
            </li>
          ))}
        </ul>
      )}
      {items.length > 0 ? (
        <ul className="lp-news" aria-label={papers ? 'Published papers' : 'Latest news'}>
          {items.map((item) => (
            <li key={item.url}>
              <a href={item.url} target="_blank" rel="noopener noreferrer">
                <h2>{item.title}</h2>
                {item.summary && <p>{item.summary}</p>}
                <p className="lp-from">{[item.source, formatPortalDate(item.date)].filter(Boolean).join(' · ')}</p>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="lp-intro">{failed ? 'The news could not be loaded just now. Please try again later.' : 'Nothing new here at the moment.'}</p>
      )}
      <p className="lp-intro">
        {papers
          ? 'Listed automatically from OpenAlex by the department named on each paper. The date is the journal issue date.'
          : 'Collected automatically from news sites. Each headline opens the original article, which is not written or checked by us.'}
      </p>
    </TabPage>
  );
}
