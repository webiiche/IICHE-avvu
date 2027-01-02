import { existsSync } from 'fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { calendarFile, durationMinutes, googleCalendarUrl, isOver } from '@/lib/calendar-link';
import { QUIZ, answer, currentStreak, questionFor, quizDay } from '@/lib/cheme-quiz';
import { readDraft, removeDraft, writeDraft } from '@/lib/drafts';
import { SEARCH_PAGES, pagesFor, searchPages } from '@/lib/quick-search';

describe('quick search', () => {
  const titles = (typed: string, profile: any = null) =>
    searchPages(pagesFor(profile ? { profile, can_access_hiring: true } : null), typed).map((p) => p.title);

  it('lists only pages that exist', () => {
    for (const { href } of SEARCH_PAGES) expect(existsSync(`app${href}/page.tsx`), href).toBe(true);
  });

  it('finds pages by the start of any word, titles first', () => {
    expect(titles('minu')[0]).toBe('Minutes of Meeting');
    expect(titles('money')).toEqual(['Statement of Accounts']);
    expect(titles('meet')[0]).toBe('Meetings');
    expect(titles('zzz')).toEqual([]);
  });

  it('hides admin and hiring pages from other members', () => {
    expect(titles('admin')).toEqual([]);
    expect(titles('hiring', { role: 'member' })).toEqual([]);
    expect(titles('admin', { is_admin: true })).toContain('Admin Panel');
    expect(titles('homepage', { role: 'member' })).toEqual([]);
    const media = pagesFor({ profile: { role: 'member' }, can_access_hiring: false, memberships: [{ committee_id: 'ea48d469-1264-4d2f-9a5c-6c35d01625b7', position: 'member' }] });
    expect(searchPages(media, 'homepage').map((page) => page.title)).toEqual(['Homepage photos']);
    expect(searchPages(media, 'admin')).toEqual([]);
  });
});

describe('add to calendar', () => {
  const event = { id: 'e1', title: 'Plant visit, day 1; bus', start: '2027-01-10T04:30:00Z' };

  it('reads typed durations', () => {
    expect(['2 hours', '90 min', '1.5 hrs', '9 AM–4 PM each day', '', null, 45].map(durationMinutes)).toEqual([120, 90, 90, 60, 60, 60, 45]);
  });

  it('writes exact times for one day', () => {
    const file = calendarFile({ ...event, duration: '2 hours', url: 'https://x.test/e' });
    expect(file).toContain('DTSTART:20270110T043000Z\r\nDTEND:20270110T063000Z');
    expect(file).toContain('SUMMARY:Plant visit\\, day 1\\; bus');
    expect(new URL(googleCalendarUrl(event)).searchParams.get('dates')).toBe('20270110T043000Z/20270110T053000Z');
  });

  it('uses whole days for several days, or when only the day is known', () => {
    const several = { ...event, end: '2027-01-12T23:59:00+05:30' };
    expect(calendarFile(several)).toContain('DTSTART;VALUE=DATE:20270110\r\nDTEND;VALUE=DATE:20270113');
    expect(new URL(googleCalendarUrl({ ...event, start: '2027-01-31' })).searchParams.get('dates')).toBe('20270131/20270201');
  });

  it('knows when it is over', () => {
    expect(isOver(event, Date.parse('2027-01-10T05:29:00Z'))).toBe(false);
    expect(isOver(event, Date.parse('2027-01-10T05:31:00Z'))).toBe(true);
    expect(isOver({ ...event, start: '' })).toBe(true);
  });
});

describe('drafts', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps each key apart, forgets after 30 days, and survives blocked storage', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => kept.set(k, v),
      removeItem: (k: string) => kept.delete(k),
    });
    writeDraft('a:form', { title: 'Hi' }, 1000);
    expect(readDraft('a:form', 2000)).toEqual({ value: { title: 'Hi' }, at: 1000 });
    expect(readDraft('b:form', 2000)).toBeNull();
    expect(readDraft('a:form', 1000 + 31 * 86_400_000)).toBeNull();
    expect(kept.size).toBe(0);
    vi.stubGlobal('localStorage', undefined);
    expect(() => { writeDraft('a', 1); removeDraft('a'); }).not.toThrow();
    expect(readDraft('a')).toBeNull();
  });
});

describe('question of the day', () => {
  it('has complete questions without repeated options', () => {
    for (const { q, options, why } of QUIZ) {
      expect(new Set(options).size, q).toBe(4);
      expect(why.length, q).toBeGreaterThan(10);
    }
    expect(new Set(QUIZ.map((x) => x.q)).size).toBe(QUIZ.length);
  });

  it('shows every question once before repeating, with the answer in every position', () => {
    const days = Array.from({ length: QUIZ.length }, (_, i) => questionFor(20_000 + i));
    expect(new Set(days.map((d) => d.question.q)).size).toBe(QUIZ.length);
    expect(new Set(days.map((d) => d.order.indexOf(0))).size).toBe(4);
  });

  it('changes at midnight in India', () => {
    expect(quizDay(new Date('2027-01-01T18:30:00Z')) - quizDay(new Date('2027-01-01T18:29:00Z'))).toBe(1);
  });

  it('counts days in a row', () => {
    const one = answer(null, 10, 2);
    const two = answer(one, 11, 0);
    expect(two).toEqual({ day: 11, choice: 0, streak: 2, best: 2 });
    expect(answer(two, 11, 3)).toBe(two);
    expect(answer(two, 14, 0)).toMatchObject({ streak: 1, best: 2 });
    expect([currentStreak(two, 11), currentStreak(two, 12), currentStreak(two, 13)]).toEqual([2, 2, 0]);
  });
});

it('a set end time is used in the calendar, and 23:59 only means the day', () => {
  const entry = { id: 'e', title: 'T', start: '2027-02-01T04:30:00Z', duration: '1 hour' };
  expect(calendarFile({ ...entry, end: '2027-02-01T12:30:00+05:30' })).toContain('DTEND:20270201T070000Z');
  expect(calendarFile({ ...entry, end: '2027-02-01T23:59:00+05:30' })).toContain('DTEND:20270201T053000Z');
});
