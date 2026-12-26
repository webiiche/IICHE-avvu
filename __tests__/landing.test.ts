import { describe, expect, it } from 'vitest';
import { ELEMENTS, elementRound } from '@/lib/elements';
import { feeText, publicAbout, safeLink, splitEvents } from '@/lib/landing';
import { tabForOldLink } from '@/lib/landing-tabs';
import { START, step, type Reactor } from '@/lib/reactor';
import { wingSymbol } from '@/lib/wing-elements';

describe('home page data', () => {
  it('never shows notes meant for the chapter', () => {
    expect(publicAbout('ChemTalk-9. Event row restored on 2 Dec 2026. Attendance was deleted.')).toBe('');
    expect(publicAbout('A talk\r\n\r\non tyres.')).toBe('A talk on tyres.');
    expect(publicAbout(null)).toBe('');
  });

  it('writes fees and allows only safe links', () => {
    expect(['700', '375 per team', 'Free', '0', '', null].map(feeText)).toEqual(['₹700', '₹375 per team', 'Free entry', 'Free entry', null, null]);
    expect(['/events', 'https://a.in', '//evil.com', 'javascript:alert(1)', 'http://a.in', ''].map(safeLink)).toEqual(['/events', 'https://a.in', null, null, null, null]);
  });

  it('keeps an event that is still going on as upcoming', () => {
    const events = [
      { start: '2027-01-06T04:30:00+00:00', end: null },
      { start: '2026-12-28T03:30:00+00:00', end: '2026-12-30T18:29:00+00:00' },
      { start: '2026-12-19T04:30:00+00:00', end: null },
      { start: '2026-07-16T04:30:00+00:00', end: null },
    ];
    const { upcoming, past } = splitEvents(events, '2026-12-30');
    expect(upcoming.map((e) => e.start.slice(0, 10))).toEqual(['2026-12-28', '2027-01-06']);
    expect(past.map((e) => e.start.slice(0, 10))).toEqual(['2026-12-19', '2026-07-16']);
    expect(splitEvents(events, '2026-12-31').upcoming).toHaveLength(1);
  });

  it('opens the right tab for old links to a part of the home page', () => {
    expect(['#events', '#photos', '#people', '#about', '#games', '#gate', '#join'].map(tabForOldLink)).toEqual(['/events', '/photos', '/people', '/about', '/play', '/gate', '/join']);
    expect(tabForOldLink('#event-1f0c-22')).toBe('/events#event-1f0c-22');
    expect(['', '#home', '#content', '#event-', '#//evil.com'].map(tabForOldLink)).toEqual([null, null, null, null, null]);
  });

  it('gives every wing its own symbol', () => {
    const wings = ['Multimedia and Content Creation Wing', 'Public Relations and Human Resources Wing', 'Research and Development Wing', 'Event and Logistics Wing', 'K-12 and Industrial Relations Wing', 'Documentation and Communications Wing', 'Web Development Wing', 'Liaison'];
    expect(wings.map(wingSymbol)).toEqual(['Mm', 'Pr', 'Rd', 'Ev', 'K', 'Dc', 'Wd', 'Li']);
    expect(wingSymbol('Sports')).toBe('Sp');
  });
});

describe('public games', () => {
  it('asks element rounds with one right answer', () => {
    expect(new Set(ELEMENTS.map(([s]) => s)).size).toBe(ELEMENTS.length);
    let before: string | null = null;
    for (let i = 0; i < 400; i++) {
      const round = elementRound(before);
      expect(new Set(round.options).size).toBe(4);
      expect(round.options.filter((o) => o === round.right)).toHaveLength(1);
      expect(ELEMENTS.some(([s, n]) => (round.toName ? s === round.ask && n === round.right : n === round.ask && s === round.right))).toBe(true);
      expect(round.ask).not.toBe(before);
      before = round.ask;
    }
  });

  const play = (valve: (now: Reactor) => boolean, seconds: number) => {
    let now = START;
    for (let t = 0; t < seconds * 30 && !now.ended; t++) now = step(now, valve(now), 1 / 30);
    return now;
  };
  it('runs away without cooling, freezes with too much, and can be kept safe', () => {
    const none = play(() => false, 60);
    expect(none.ended).toBe('hot');
    expect(none.time).toBeGreaterThan(3);
    expect(play(() => true, 60).ended).toBe('cold');
    const careful = play((now) => now.temperature > 78, 45);
    expect(careful.ended).toBeNull();
    expect(careful.points).toBeGreaterThan(400);
    // It gets harder, so nobody plays for ever.
    expect(play((now) => now.temperature > 78, 600).ended).toBe('hot');
  });
});
