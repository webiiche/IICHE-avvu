import { describe, expect, it } from 'vitest';
import { checkNewsPost, departmentPapers, isOurDepartment, newsTopic, onTopic, parseRss, tidyNews, webLink, type NewsItem } from '@/lib/news';

const item = (title: string, date = '2026-12-24T00:00:00.000Z', url = `https://x.test/${encodeURIComponent(title)}`): NewsItem => ({ title, url, source: 'X', date });

describe('reading feeds', () => {
  it('reads Google News items and takes the publisher off the title', () => {
    const xml = `<rss><channel><title>skip</title><item><title>Fire at A &amp; B unit - The Hindu</title><link>https://news.test/1?a=1&amp;b=2</link><pubDate>Tue, 22 Dec 2026 10:49:53 GMT</pubDate><description>&lt;a href="x"&gt;Fire&lt;/a&gt;</description><source url="https://h.test">The Hindu</source></item></channel></rss>`;
    expect(parseRss(xml)).toEqual([{ title: 'Fire at A & B unit', url: 'https://news.test/1?a=1&b=2', source: 'The Hindu', date: '2026-12-22T10:49:53.000Z' }]);
  });

  it('reads CDATA, cleans HTML and keeps a short summary', () => {
    const xml = `<item><title><![CDATA[C&amp;EN: CO<sub>2</sub> reuse]]></title><link>https://c.test/2</link><pubDate>24 Dec 2026 17:25:00 +0000</pubDate><description><![CDATA[<p>${'word '.repeat(100)}</p>]]></description></item>`;
    const [news] = parseRss(xml, 'C&EN');
    expect(news.title).toBe('C&EN: CO2 reuse');
    expect(news.summary!.length).toBeLessThanOrEqual(221);
    expect(news.summary).toMatch(/word…$/);
  });

  it('skips broken items and links that are not web pages', () => {
    const make = (link: string, date: string) => `<item><title>T</title><link>${link}</link><pubDate>${date}</pubDate></item>`;
    expect(parseRss(make('javascript:alert(1)', 'Tue, 22 Dec 2026 10:49:53 GMT') + make('https://a.test', 'soon') + '<html>error page</html>', 'S')).toEqual([]);
    expect(webLink('data:text/html,x')).toBeNull();
  });
});

describe('tidying', () => {
  it('puts the newest first and shows a story once', () => {
    const titles = tidyNews([
      item('Refinery expansion approved in Gujarat', '2026-12-20T00:00:00.000Z'),
      item('Five missing after explosion at chemical plant in northern China', '2026-12-23T00:00:00.000Z'),
      item('5 missing after explosion at chemical plant in northern China', '2026-12-24T00:00:00.000Z'),
      item('Workers injured in explosion at Ranipet chemical factory', '2026-12-22T00:00:00.000Z'),
    ]).map((n) => n.title);
    expect(titles).toEqual(['5 missing after explosion at chemical plant in northern China', 'Workers injured in explosion at Ranipet chemical factory', 'Refinery expansion approved in Gujarat']);
  });

  it('sees a blast and an explosion as the same story', () => {
    expect(tidyNews([item('Five missing after China chemical plant blast'), item('2 Dead, 5 Missing After Explosion at Chemical Plant in China')])).toHaveLength(1);
  });

  it('leaves out results that are not about the topic', () => {
    expect(onTopic('internships', item('DRDO opens 144 paid internships'))).toBe(true);
    expect(onTopic('internships', item('IOCL Refinery Apprentice 3rd DV List 2026 Out'))).toBe(false);
    expect(onTopic('internships', item('Refinery profits rise'))).toBe(false);
    expect(onTopic('incidents', item('Refinery profits rise'))).toBe(false);
    expect(onTopic('industry', item('Refinery profits rise'))).toBe(true);
    expect(onTopic('industry', item('Deepak Fertilisers Share Price Today'))).toBe(false);
    expect(onTopic('industry', item('Prime minister pledges relief fund'))).toBe(false);
    expect(onTopic('incidents', item('6 children in hospital after gas leak at Phoenix home'))).toBe(false);
    expect(onTopic('industry', item('Fertiliser subsidy tops budget, says minister'))).toBe(false);
    expect(onTopic('incidents', item('Oil refinery on fire after drone attack'))).toBe(false);
    expect(onTopic('incidents', item('4 workers dead in toxic gas leak at Durgapur steel plant'))).toBe(true);
    expect(onTopic('internships', item('How I landed a Google internship at 20'))).toBe(false);
  });

  it('opens Industry for an unknown topic', () => {
    expect([newsTopic('incidents'), newsTopic('x'), newsTopic(['a'])]).toEqual(['incidents', 'industry', 'industry']);
  });
});

describe('department papers', () => {
  const ours = 'Department of Chemical Engineering and Materials Science, Amrita School of Engineering, Coimbatore, Amrita Vishwa Vidyapeetham, India';
  const work = (over = {}) => ({
    title: 'Ag–MnO<sub>2</sub> sensing', doi: 'https://doi.org/10.1/x', publication_date: '2026-12-01', type: 'article',
    authorships: [{ author: { display_name: 'A. Ours' }, raw_affiliation_strings: [ours] }, { author: { display_name: 'B. Other' }, raw_affiliation_strings: ['Chemical Engineering, IIT Madras'] }],
    primary_location: { source: { display_name: 'Fuel' } }, ...over,
  });

  it('keeps our papers and names only our authors', () => {
    expect(departmentPapers([work(), work()])).toEqual([{ title: 'Ag–MnO2 sensing', url: 'https://doi.org/10.1/x', source: 'Fuel', date: '2026-12-01', summary: 'From our department: A. Ours' }]);
  });

  it('drops data sets and papers where no single author is ours', () => {
    const split = [{ author: { display_name: 'C' }, raw_affiliation_strings: ['Physics, Amrita Vishwa Vidyapeetham'] }, { author: { display_name: 'D' }, raw_affiliation_strings: ['Chemical Engineering, NIT Trichy'] }];
    expect(departmentPapers([work({ type: 'dataset' }), work({ authorships: split }), work({ authorships: null })])).toEqual([]);
    expect(isOurDepartment('Department of Chemical Engineering, Amrita Vishwa Vidyapeetham, Amritapuri')).toBe(false);
  });
});

describe('posting', () => {
  it('checks what was typed', () => {
    expect(checkNewsPost({ title: ' A ', body: ' b ', link: 'iocl.com/apply' })).toEqual({ title: 'A', body: 'b', link: 'https://iocl.com/apply' });
    expect(checkNewsPost({ title: 'A', body: 'b', link: '' })).toEqual({ title: 'A', body: 'b', link: null });
    expect(checkNewsPost({ title: 'A', body: ' ', link: '' })).toHaveProperty('error');
    expect(checkNewsPost({ title: 'A', body: 'b', link: 'javascript:alert(1)' })).toHaveProperty('error');
  });
});
