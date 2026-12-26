import { departmentPapers, onTopic, parseRss, tidyNews, type NewsItem, type NewsTopic, type OpenAlexWork } from '@/lib/news';

/** Server only. Everyone shares one saved copy of each feed, so visits do not add requests to the news sites. */
const HALF_HOUR = 1800;
const DAY = 86_400;

function googleNews(q: string): Feed {
  return { url: `https://news.google.com/rss/search?${new URLSearchParams({ q, hl: 'en-IN', gl: 'IN', ceid: 'IN:en' })}` };
}

type Feed = { url: string; source?: string };

const FEEDS: Record<Exclude<NewsTopic, 'department'>, Feed[]> = {
  industry: [
    googleNews('("chemical industry" OR petrochemical OR refinery OR "fertiliser plant" OR "specialty chemicals" OR "chemical plant") India when:14d'),
    { url: 'https://cen.acs.org/feeds/rss/latestnews.xml', source: 'Chemical & Engineering News' },
  ],
  innovations: [
    googleNews('("chemical engineers" OR "chemical engineering" OR catalysts OR "carbon capture" OR "green hydrogen") (researchers OR breakthrough) when:14d'),
    { url: 'https://phys.org/rss-feed/chemistry-news/', source: 'Phys.org' },
  ],
  incidents: [
    googleNews('("chemical plant" OR "chemical factory" OR "chemical unit" OR refinery OR "gas leak") (explosion OR fire OR blast OR leak) when:14d'),
  ],
  internships: [
    googleNews('("chemical engineering" OR refinery OR petroleum OR fertilizers) (intitle:internship OR intitle:apprentice OR intitle:trainee) India when:45d'),
    googleNews('intitle:internship (engineering OR BTech OR chemical) India when:30d'),
  ],
};

async function load(url: string, revalidate: number): Promise<Response> {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NewsReader/1.0)' },
    next: { revalidate },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`${new URL(url).hostname} answered ${response.status}`);
  return response;
}

async function loadPapers(): Promise<NewsItem[]> {
  const query = new URLSearchParams({
    // Amrita Vishwa Vidyapeetham. The start date moves once a year, so the saved copy stays usable if a refresh fails.
    filter: `institutions.id:I81556334,raw_affiliation_strings.search:"chemical engineering",from_publication_date:${new Date().getUTCFullYear() - 1}-01-01`,
    sort: 'publication_date:desc',
    per_page: '100',
    select: 'title,doi,publication_date,type,authorships,primary_location',
  });
  // Works without a key. A free one gives us our own daily limit.
  if (process.env.OPENALEX_API_KEY) query.set('api_key', process.env.OPENALEX_API_KEY);
  const data = (await (await load(`https://api.openalex.org/works?${query}`, DAY)).json()) as { results?: OpenAlexWork[] };
  return departmentPapers(data.results ?? []);
}

/** `failed` is true only when no source answered. One source being down just makes the list shorter. */
export async function loadNews(topic: NewsTopic): Promise<{ items: NewsItem[]; failed: boolean }> {
  const jobs = topic === 'department'
    ? [loadPapers()]
    : FEEDS[topic].map(async ({ url, source }) => parseRss(await (await load(url, HALF_HOUR)).text(), source));
  const results = await Promise.allSettled(jobs);
  for (const result of results) {
    if (result.status === 'rejected') console.error(`[news] ${topic}:`, result.reason instanceof Error ? result.reason.message : 'failed');
  }
  const items = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
  return {
    items: topic === 'department' ? items.slice(0, 40) : tidyNews(items.filter((item) => onTopic(topic, item))),
    failed: results.every((result) => result.status === 'rejected'),
  };
}
