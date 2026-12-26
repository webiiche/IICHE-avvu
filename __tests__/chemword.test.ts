import { describe, expect, it } from 'vitest';
import { NO_STATS, WORDS, addGuess, gameNumber, letterMarks, markGuess, openGame, outcome, shareText, winStreak, wordDay, wordFor, type Game } from '@/lib/chemword';

const short = (guess: string, word: string) => markGuess(guess, word).map((m) => m[0]).join('');
const START = wordDay(new Date('2026-12-26T06:00:00Z'));

describe('ChemWord', () => {
  it('has different words of 5 to 7 plain letters, each explained', () => {
    for (const [word, meaning] of WORDS) {
      expect(word).toMatch(/^[A-Z]{5,7}$/);
      expect(meaning.length, word).toBeGreaterThan(12);
      expect(meaning.toUpperCase().split(/[^A-Z]+/), word).not.toContain(word);
    }
    expect(new Set(WORDS.map(([w]) => w)).size).toBe(WORDS.length);
  });

  it('uses every word once before repeating', () => {
    expect(new Set(WORDS.map((_, i) => wordFor(START + i).word)).size).toBe(WORDS.length);
    expect(gameNumber(START)).toBe(1);
  });

  it('marks letters, also when they come twice', () => {
    expect(short('VALVE', 'VALVE')).toBe('rrrrr');
    expect(short('STEAM', 'MOLAR')).toBe('nnnrn');
    // VALVE has one L (third) and one A (second)
    expect(markGuess('LLAMA', 'VALVE')).toEqual(['near', 'none', 'near', 'none', 'none']);
    expect(markGuess('SEEDS', 'STEAM')).toEqual(['right', 'none', 'right', 'none', 'none']);
  });

  it('keeps the best mark for each key', () => {
    expect(letterMarks(['EAAAA', 'AAAAE'], 'VALVE')).toMatchObject({ E: 'right', A: 'right' });
  });

  it('counts wins in a row, and a loss ends them', () => {
    const win = (saved: Game | null, day: number) => addGuess(openGame(saved, day), wordFor(day).word);
    const two = win(win(null, START), START + 1);
    expect(two.stats).toEqual({ played: 2, wins: 2, streak: 2, best: 2, lastWin: START + 1 });
    expect(addGuess(two, 'AAAAA')).toBe(two);
    expect([winStreak(two.stats, START + 2), winStreak(two.stats, START + 3)]).toEqual([2, 0]);
    expect(win(two, START + 5).stats).toMatchObject({ streak: 1, best: 2 });
    let lost = openGame(two, START + 2);
    for (let i = 0; i < 6; i++) lost = addGuess(lost, 'Q'.repeat(wordFor(START + 2).word.length));
    expect(outcome(lost.guesses, wordFor(START + 2).word)).toBe('lost');
    expect(lost.stats).toMatchObject({ played: 3, wins: 2, streak: 0, best: 2 });
  });

  it('shares squares without the word', () => {
    const { word } = wordFor(START);
    const text = shareText({ day: START, guesses: ['Q'.repeat(word.length), word], stats: NO_STATS });
    expect(text).toBe(`ChemWord 1: 2/6\n${'⬛'.repeat(word.length)}\n${'🟩'.repeat(word.length)}`);
  });
});
