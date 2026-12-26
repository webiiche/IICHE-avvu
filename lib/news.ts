/** Chemical engineering news: the topics, and turning feeds into a clean list. No network calls here. */

export type NewsTopic = 'industry' | 'innovations' | 'incidents' | 'internships' | 'department';

export const NEWS_TOPICS: { id: NewsTopic; title: string; intro: string }[] = [
  { id: 'industry', title: 'Industry', intro: 'Chemical, petrochemical, refining and fertiliser companies, with a focus on India.' },
  { id: 'innovations', title: 'Innovations', intro: 'New processes, catalysts, materials and clean energy research from around the world.' },
  { id: 'incidents', title: 'Incidents', intro: 'Fires, leaks and explosions at plants, to learn process safety from.' },
  { id: 'internships', title: 'Internships', intro: 'Internships, apprenticeships and trainee posts. Always check the dates on the official notice before applying.' },
  { id: 'department', title: 'Our department', intro: 'Papers and projects from the Department of Chemical Engineering and Materials Science, Coimbatore.' },
];

/** Where internships are listed and applied for. */
export const APPLY_SITES = [
  { href: 'https://internship.aicte-india.org/', name: 'AICTE Internship Portal', about: 'Government and company internships for engineering students' },
  { href: 'https://nats.education.gov.in/', name: 'NATS', about: 'Paid apprenticeships for graduates and diploma holders' },
  { href: 'https://www.apprenticeshipindia.gov.in/', name: 'Apprenticeship India', about: 'Apprentice posts at PSUs and private companies' },
  { href: 'https://internshala.com/internships/chemical-engineering-internship/', name: 'Internshala', about: 'Chemical engineering internships' },
];

export function newsTopic(value: unknown): NewsTopic {
  return NEWS_TOPICS.find((topic) => topic.id === value)?.id ?? 'industry';
}

export type NewsItem = { title: string; url: string; source: string; date: string; summary?: string };

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…' };

function decode(text: string): string {
  return text.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (all, dec, hex, name) => {
    if (name) return NAMED[name.toLowerCase()] ?? all;
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

/** Plain text from a feed field or a paper title, which may hold HTML, once or twice escaped. */
export function plainText(raw: string): string {
  const once = decode(raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'));
  return decode(once.replace(/<\/?[a-z][^>]*>/gi, '')).replace(/\s+/g, ' ').trim();
}

/** Only web links are ever shown, so a feed cannot put a script in one. */
export function webLink(value: unknown): string | null {
  try {
    const url = new URL(String(value ?? '').trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

function clip(text: string, max = 220): string {
  return text.length <= max ? text : `${text.slice(0, max).replace(/\s+\S*$/, '')}…`;
}

/** Reads an RSS feed. `source` is for feeds from one publisher; Google News names the publisher on each item. */
export function parseRss(xml: string, source?: string): NewsItem[] {
  const items: NewsItem[] = [];
  for (const [, item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)) {
    const field = (name: string) => item.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? '';
    const url = webLink(plainText(field('link')));
    const time = Date.parse(plainText(field('pubDate')));
    const from = source ?? plainText(field('source'));
    let title = plainText(field('title'));
    if (!source && from && title.endsWith(` - ${from}`)) title = title.slice(0, -from.length - 3).trim();
    if (!url || !title || Number.isNaN(time)) continue;
    // The description of a Google News item only repeats its title.
    const summary = source ? clip(plainText(field('description'))) : '';
    items.push({ title, url, source: from, date: new Date(time).toISOString(), ...(summary ? { summary } : {}) });
  }
  return items;
}

const COMMON = new Set(['after', 'with', 'from', 'that', 'this', 'over', 'into', 'says', 'their', 'india', 'chemical', 'plant']);
const SAME_WORD: Record<string, string> = { blast: 'explosion', explosions: 'explosion', blaze: 'fire', chinese: 'china', killed: 'dead', dies: 'dead' };
function keyWords(title: string): Set<string> {
  const words = title.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? [];
  return new Set(words.filter((word) => !COMMON.has(word)).map((word) => SAME_WORD[word] ?? word));
}

/** Newest first, with one entry for a story that several papers carry. */
export function tidyNews(items: NewsItem[], limit = 30): NewsItem[] {
  const kept: { item: NewsItem; words: Set<string> }[] = [];
  for (const item of [...items].sort((a, b) => b.date.localeCompare(a.date))) {
    const words = keyWords(item.title);
    const same = kept.some((other) => {
      if (other.item.url === item.url || other.item.title === item.title) return true;
      const shared = [...words].filter((word) => other.words.has(word)).length;
      return shared >= 3 && shared / Math.min(words.size, other.words.size) >= 0.6;
    });
    if (!same) kept.push({ item, words });
    if (kept.length >= limit) break;
  }
  return kept.map((entry) => entry.item);
}

/** Every pattern of a topic has to be in the headline. */
const MUST_MENTION: Partial<Record<NewsTopic, RegExp[]>> = {
  industry: [/chemical|petro|refiner|fertili[sz]er|polymer|plastic|pharma|drugmaker|ammonia|methan|hydrogen|LNG|crude|feedstock|catalyst|solvent|caustic|ethylene|sulphur|sulfur|\burea\b|paints?\b/i],
  incidents: [
    /\b(fires?|blaze|blasts?|explo\w+|leak\w*|spill\w*|toxic)\b/i,
    /chemical|factory|refiner|petro|fertili[sz]er|pharma|industrial|\b(plants?|units?|boiler|reactor|pipeline|ammonia|chlorine)\b/i,
  ],
  internships: [/\b(interns?|internships?|apprentic\w+|trainees?|fellowships?)\b/i],
};
const NOT_NEWS: Partial<Record<NewsTopic, RegExp>> = {
  industry: /\b(share|stock) price|\bstocks?\b|\bshares\b|\bstake\b|market (size|share|cap)|in pictures|chempics|subsid|jihad|\bPM\b|\bCM\b|minister|congress|\bBJP\b|sitharaman|farmers?\b|\bFM\b/i,
  // Plants hit in a war are not process safety cases.
  incidents: /ukrain|drone|missile|airstrike|\bstrikes?\b|\battack/i,
  internships: /\b(DV|short) ?list|admit card|\bcut-?offs?\b|answer key|cancelled|how i\b|\bquits?\b|\bsecures?\b|\blanded\b|civil engineering|curriculum/i,
};

/** Drops search results that are not about the topic, such as share prices, exam lists and house fires. */
export function onTopic(topic: NewsTopic, item: NewsItem): boolean {
  if (/\bTag \|/.test(item.title) || NOT_NEWS[topic]?.test(item.title)) return false;
  return (MUST_MENTION[topic] ?? []).every((pattern) => pattern.test(item.title));
}

/** The slice of an OpenAlex record that we ask for. */
export type OpenAlexWork = {
  title?: string | null;
  doi?: string | null;
  publication_date?: string | null;
  type?: string | null;
  authorships?: { author?: { display_name?: string | null } | null; raw_affiliation_strings?: string[] | null }[] | null;
  primary_location?: { landing_page_url?: string | null; source?: { display_name?: string | null } | null } | null;
};

const PAPER_TYPES = new Set(['article', 'review', 'conference-paper', 'preprint', 'book-chapter', 'letter']);

export function isOurDepartment(affiliation: string): boolean {
  return /amrita/i.test(affiliation) && /chemical\s+eng/i.test(affiliation) && !/amritapuri|kollam|bengaluru|bangalore|chennai|kochi/i.test(affiliation);
}

/** Papers with at least one author from our department. Those authors are the ones named. */
export function departmentPapers(works: OpenAlexWork[]): NewsItem[] {
  const seen = new Set<string>();
  const papers: NewsItem[] = [];
  for (const work of works) {
    const ours = (work.authorships ?? []).filter((a) => (a.raw_affiliation_strings ?? []).some(isOurDepartment));
    const title = plainText(work.title ?? '');
    const url = webLink(work.doi) ?? webLink(work.primary_location?.landing_page_url);
    const key = title.toLowerCase();
    if (!ours.length || !title || !url || !work.publication_date || !PAPER_TYPES.has(work.type ?? '') || seen.has(key)) continue;
    seen.add(key);
    const names = ours.map((a) => a.author?.display_name).filter((name): name is string => Boolean(name));
    papers.push({
      title,
      url,
      source: plainText(work.primary_location?.source?.display_name ?? '') || 'Research paper',
      date: work.publication_date,
      ...(names.length ? { summary: `From our department: ${names.join(', ')}` } : {}),
    });
  }
  return papers;
}

export type NewsPost = {
  id: string;
  topic: NewsTopic;
  title: string;
  body: string;
  link: string | null;
  closes_on: string | null;
  author_id: string | null;
  created_at: string;
  author?: { name?: string | null } | { name?: string | null }[] | null;
};

/** What the form may send, or the reason it may not. */
export function checkNewsPost(draft: { title: string; body: string; link: string }): { error: string } | { title: string; body: string; link: string | null } {
  const title = draft.title.trim();
  const body = draft.body.trim();
  const typed = draft.link.trim();
  if (!title || !body) return { error: 'Write a title and a few lines about it.' };
  if (title.length > 200) return { error: 'Keep the title under 200 letters.' };
  if (body.length > 3000) return { error: 'Keep the details under 3000 letters.' };
  if (!typed) return { title, body, link: null };
  const link = webLink(/^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`);
  if (!link) return { error: 'That link does not look right. Copy it from the address bar.' };
  return { title, body, link };
}
