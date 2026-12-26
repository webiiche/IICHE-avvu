import { describe, expect, it } from 'vitest';
import { NO_STATS } from '@/lib/chemword';
import { ALL_WORDS, COMMON_WORDS } from '@/lib/ladder-words';
import { readLadder } from '@/lib/ladder-points';
import { LADDERS, climb, ladderFor, ladderNumber, ladderPoints, ladderShareText, ladderState, oneLetterApart, openLadder, shortestPath, showAnswer } from '@/lib/word-ladder';
import { quizDay } from '@/lib/cheme-quiz';

const day = quizDay(new Date('2026-12-26T06:00:00Z'));
const play = (words: string[]) => words.reduce((game, word) => climb(game, word), openLadder(null, day));

describe('word ladder', () => {
  it('can always be solved with everyday words, and never in fewer steps than shown as best', () => {
    for (const pair of LADDERS) {
      const [from, to] = pair.split(' ');
      expect(COMMON_WORDS.has(from) && COMMON_WORDS.has(to), pair).toBe(true);
      const easy = shortestPath(from, to, COMMON_WORDS);
      const best = shortestPath(from, to, ALL_WORDS);
      expect(easy, pair).not.toBeNull();
      expect(easy!.length, pair).toBe(best!.length);
      expect(easy!.length - 1, pair).toBeGreaterThanOrEqual(3);
      expect(easy!.length - 1, pair).toBeLessThanOrEqual(6);
      for (let i = 1; i < easy!.length; i++) expect(oneLetterApart(easy![i - 1], easy![i]) && COMMON_WORDS.has(easy![i]), pair).toBe(true);
    }
  }, 30_000);

  it('does not repeat for more than a year', () => {
    expect(LADDERS.length).toBeGreaterThan(366);
    expect(new Set(LADDERS.map((pair) => pair.split(' ').sort().join(' '))).size).toBe(LADDERS.length);
    expect([ladderNumber(day), ladderFor(day)]).toEqual([1, { from: 'LEAD', to: 'GOLD' }]);
    expect(ladderFor(day + LADDERS.length)).toEqual(ladderFor(day));
  });

  it('climbs, steps back to an earlier word, and wins', () => {
    expect(play(['LOAD', 'GOLD']).path).toEqual(['LEAD', 'LOAD']);
    expect(play(['LOAD', 'ROAD', 'LOAD']).path).toEqual(['LEAD', 'LOAD']);
    const won = play(['LOAD', 'GOAD', 'GOLD']);
    expect([ladderState(won), won.stats.wins, won.stats.streak]).toEqual(['won', 1, 1]);
    expect(climb(won, 'COLD')).toBe(won);
    expect(ladderShareText(won, 3)).toBe('Word Ladder 1: LEAD to GOLD\n3 steps (best possible: 3)\n⬜⬜⬜🟩\n🟩⬜⬜🟩\n🟩🟩🟩🟩'.replace('⬜⬜⬜🟩\n🟩⬜⬜🟩', '⬜🟩⬜🟩\n🟩🟩⬜🟩'));
    expect(openLadder(won, day + 1)).toMatchObject({ path: [ladderFor(day + 1).from], hints: 0, stats: won.stats });
  });

  it('ends the run when the answer is shown', () => {
    const game = { ...openLadder(null, day), stats: { ...NO_STATS, streak: 4, best: 4 } };
    expect(showAnswer(game)).toMatchObject({ shown: true, stats: { played: 1, wins: 0, streak: 0, best: 4 } });
  });

  it('gives points only for a real ladder of today or yesterday', () => {
    const path = ['LEAD', 'LOAD', 'GOAD', 'GOLD'];
    expect(readLadder({ day, path, hints: 0 }, day)).toEqual({ day, points: 6 });
    expect(readLadder({ day, path, hints: 2 }, day + 1)).toEqual({ day, points: 4 });
    expect(ladderPoints(20, 3, 0)).toBe(1);
    const bad = [null, {}, { day: day - 2, path, hints: 0 }, { day, path, hints: -1 }, { day, path, hints: 0.5 }, { day, path: 'LEAD', hints: 0 }, { day, path: ['LEAD', 'GOLD'], hints: 0 }, { day, path: ['LEAD', 'LOAD', 'GOAD'], hints: 0 }, { day, path: ['LOAD', 'GOAD', 'GOLD'], hints: 0 }, { day, path: ['LEAD', 'LXAD', 'LOAD', 'GOAD', 'GOLD'], hints: 0 }, { day, path: Array(200).fill('LEAD'), hints: 0 }, { day, path: [1, 2], hints: 0 }];
    for (const sent of bad) expect(readLadder(sent, day), JSON.stringify(sent)?.slice(0, 80)).toBeNull();
  });
});
