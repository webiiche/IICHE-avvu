import { afterEach, describe, expect, it, vi } from 'vitest';
import { DATED_FACTS, FACTS, factFor } from '@/lib/cheme-facts';
import { quizDay } from '@/lib/cheme-quiz';
import { wordFor } from '@/lib/chemword';
import { dayKey, pointsFor, readResult, reportGame } from '@/lib/game-points';
import { greeting } from '@/lib/greeting';

const at = (day: string, time = '10:00') => greeting(new Date(`${day}T${time}:00+05:30`));

describe('greeting', () => {
  it('follows the time in India', () => {
    expect(['04:59', '05:00', '12:00', '17:00', '22:00', '00:10'].map((t) => at('2027-01-05', t).hello)).toEqual([
      'Hello', 'Good morning', 'Good afternoon', 'Good evening', 'Hello', 'Hello',
    ]);
  });

  it.each([
    ['2026-12-31', '3 days off from tomorrow. Enjoy!'],
    ['2027-01-01', 'Happy New Year!'],
    ['2027-01-12', 'Enjoy the winter break'],
    ['2027-01-15', 'Happy Pongal!'],
    ['2027-01-30', 'Mid-term exams start on Monday for some batches. All the best!'],
    ['2027-01-31', 'Mid-term exams start tomorrow for some batches. All the best!'],
    ['2027-02-04', 'All the best to everyone writing exams'],
    ['2027-06-15', 'Today is Muharram'],
    ['2027-01-05', null],
    ['2028-01-05', null],
  ])('%s: %s', (day, line) => expect(at(day).line).toBe(line));
});

describe('daily fact', () => {
  it('uses real dates and shows every other fact before repeating', () => {
    for (const key of Object.keys(DATED_FACTS)) expect(new Date(`2028-${key}T00:00:00Z`).toISOString().slice(5, 10)).toBe(key);
    expect(new Set(FACTS.map((_, i) => FACTS[(i * 17) % FACTS.length])).size).toBe(FACTS.length);
    expect(factFor(quizDay(new Date('2027-06-22T06:00:00Z')))).toMatchObject({ dated: true, text: expect.stringContaining('AIChE') });
    expect(factFor(quizDay(new Date('2027-01-04T06:00:00Z'))).dated).toBe(false);
  });
});

describe('leaderboard points', () => {
  const day = quizDay(new Date('2027-01-05T06:00:00Z'));
  const { word } = wordFor(day);
  const miss = 'Q'.repeat(word.length);
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('scores the question and ChemWord', () => {
    expect(pointsFor({ day, choice: 0 })).toEqual({ game: 'quiz', points: 3 });
    expect(pointsFor({ day, choice: 2 })).toEqual({ game: 'quiz', points: 1 });
    expect(pointsFor({ day, guesses: [word] })?.points).toBe(6);
    expect(pointsFor({ day, guesses: [miss, miss, miss, miss, miss, word] })?.points).toBe(1);
    expect(pointsFor({ day, guesses: Array(6).fill(miss) })).toBeNull();
    expect(dayKey(day)).toBe('2027-01-05');
  });

  it('accepts only finished games of today or yesterday', () => {
    expect(readResult({ day, choice: 0 }, day)).toEqual({ day, choice: 0 });
    expect(readResult({ day, choice: 0 }, day + 1)).not.toBeNull();
    for (const bad of [null, {}, { day: day - 2, choice: 0 }, { day: day + 1, choice: 0 }, { day, choice: 9 }, { day, choice: '0' }, { day, guesses: [] }, { day, guesses: [miss] }, { day, guesses: [word, word] }, { day, guesses: ['X', word] }, { day, guesses: Array(7).fill(word) }]) {
      expect(readResult(bad, day), JSON.stringify(bad)).toBeNull();
    }
  });

  it('sends once, and again only after a failure', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-05T06:00:00Z') });
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
    const send = vi.fn().mockResolvedValueOnce({ ok: false }).mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', send);
    for (let i = 0; i < 3; i++) await reportGame('u', { day, choice: 1 });
    expect(send).toHaveBeenCalledTimes(2);
  });
});
