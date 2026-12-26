import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import NewsPosts from '@/components/news/NewsPosts';
import DashboardAtmosphere from '@/components/react-bits/DashboardAtmosphere';
import { createClient } from '@/lib/supabase/server';
import { formatPortalDate, istDayKey } from '@/lib/portal-date';
import { NEWS_TOPICS, newsTopic, type NewsPost, type NewsTopic } from '@/lib/news';
import { loadNews } from '@/lib/news-feeds';

export const metadata: Metadata = { title: 'Chemical engineering news' };

const APPLY_SITES = [
  { href: 'https://internship.aicte-india.org/', name: 'AICTE Internship Portal', about: 'Government and company internships for engineering students' },
  { href: 'https://nats.education.gov.in/', name: 'NATS', about: 'Paid apprenticeships for graduates and diploma holders' },
  { href: 'https://www.apprenticeshipindia.gov.in/', name: 'Apprenticeship India', about: 'Apprentice posts at PSUs and private companies' },
  { href: 'https://internshala.com/internships/chemical-engineering-internship/', name: 'Internshala', about: 'Chemical engineering internships' },
];

async function loadPosts(topic: NewsTopic): Promise<NewsPost[]> {
  const supabase = await createClient();
  let query = supabase
    .from('news_posts')
    .select('id, topic, title, body, link, closes_on, author_id, created_at, author:profiles!news_posts_author_id_fkey(name)')
    .eq('topic', topic);
  if (topic === 'internships') query = query.or(`closes_on.is.null,closes_on.gte.${istDayKey(new Date())}`);
  const { data, error } = await query.order('created_at', { ascending: false }).limit(50);
  if (error) console.error('[news] posts:', error.message);
  return (data ?? []) as NewsPost[];
}

async function Posts({ topic }: { topic: NewsTopic }) {
  return <NewsPosts topic={topic} posts={await loadPosts(topic)} />;
}

async function Feed({ topic }: { topic: NewsTopic }) {
  const { items, failed } = await loadNews(topic);
  const papers = topic === 'department';
  if (!items.length) {
    return (
      <p className="premium-panel rounded-2xl p-5 text-sm text-gray-600">
        {failed ? 'The news could not be loaded just now. Please try again in a few minutes.' : 'Nothing new here at the moment.'}
      </p>
    );
  }
  return (
    <section aria-label={papers ? 'Published papers' : 'Latest news'} className="space-y-3">
      <h2 className="dashboard-section-title text-lg font-bold">{papers ? 'Published papers' : 'Latest news'}</h2>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.url} className="premium-panel rounded-2xl p-4">
            <h3 className="font-bold leading-snug text-gray-900">
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="break-words hover:underline">
                {item.title}
                <ExternalLink className="ml-1.5 inline h-3.5 w-3.5 align-baseline opacity-60" aria-hidden />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </h3>
            {item.summary && <p className="mt-1.5 break-words text-sm text-gray-700">{item.summary}</p>}
            <p className="mt-1.5 text-xs text-gray-500">{[item.source, formatPortalDate(item.date)].filter(Boolean).join(' · ')}</p>
          </li>
        ))}
      </ul>
      <p className="text-xs text-gray-600">
        {papers
          ? 'Listed automatically from OpenAlex by the department named on each paper, so a new paper can take a few weeks to appear. The date is the journal issue date.'
          : 'Collected automatically from news sites and refreshed about every half hour. Each headline opens the original article.'}
      </p>
    </section>
  );
}

export default function NewsPage({ searchParams }: { searchParams: { topic?: string | string[] } }) {
  const topic = newsTopic(searchParams.topic);
  const { intro } = NEWS_TOPICS.find((entry) => entry.id === topic)!;

  return (
    <div className="relative min-h-screen overflow-hidden bg-mesh">
      <DashboardAtmosphere />
      <PageHeader title="Chemical engineering news" gradientTitle />
      <main className="relative z-10 mx-auto max-w-3xl space-y-5 px-3 py-6 sm:px-6">
        <nav aria-label="News topics" className="flex flex-wrap gap-2">
          {NEWS_TOPICS.map((entry) => (
            <Link
              key={entry.id}
              href={`/dashboard/news?topic=${entry.id}`}
              prefetch={false}
              aria-current={entry.id === topic ? 'page' : undefined}
              className={`rounded-xl px-4 py-2 text-sm font-semibold ${entry.id === topic ? 'btn-gradient-blue' : 'premium-panel text-gray-700'}`}
            >
              {entry.title}
            </Link>
          ))}
        </nav>
        <p className="text-sm text-gray-600">{intro}</p>
        {topic === 'internships' && (
          <section aria-label="Where to apply" className="grid gap-3 sm:grid-cols-2">
            {APPLY_SITES.map((site) => (
              <a key={site.href} href={site.href} target="_blank" rel="noopener noreferrer" className="premium-panel rounded-2xl p-4 hover:shadow-xl">
                <span className="block text-sm font-bold text-gray-900">{site.name}</span>
                <span className="block text-xs text-gray-600">{site.about}</span>
              </a>
            ))}
          </section>
        )}
        <Suspense key={`posts-${topic}`} fallback={null}>
          <Posts topic={topic} />
        </Suspense>
        <Suspense key={topic} fallback={<p className="premium-panel rounded-2xl p-5 text-sm text-gray-600">Loading the latest…</p>}>
          <Feed topic={topic} />
        </Suspense>
      </main>
    </div>
  );
}
