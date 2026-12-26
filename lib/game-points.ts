import { questionFor, quizDay } from '@/lib/cheme-quiz';
import { TRIES, outcome, wordFor } from '@/lib/chemword';

export type GameResult = { day: number; choice: number } | { day: number; guesses: string[] };

/** Question: 3 for the right answer, 1 for trying. ChemWord: 6 on the first try down to 1 on the last. */
export function pointsFor(result: GameResult): { game: 'quiz' | 'chemword'; points: number } | null {
  if ('choice' in result) return { game: 'quiz', points: result.choice === 0 ? 3 : 1 };
  const solved = outcome(result.guesses, wordFor(result.day).word) === 'won';
  return solved ? { game: 'chemword', points: TRIES + 1 - result.guesses.length } : null;
}

/** What a browser sent, if it is a finished game of today (or of yesterday, for one ended around midnight). */
export function readResult(body: unknown, today: number = quizDay()): GameResult | null {
  const sent = (body ?? {}) as { day?: unknown; choice?: unknown; guesses?: unknown };
  const { day, choice, guesses } = sent;
  if (typeof day !== 'number' || (day !== today && day !== today - 1)) return null;
  if (Number.isInteger(choice) && Number(choice) >= 0 && Number(choice) < questionFor(day).order.length) return { day, choice: Number(choice) };
  if (!Array.isArray(guesses) || guesses.length > TRIES) return null;
  const { word } = wordFor(day);
  if (!guesses.every((guess) => typeof guess === 'string' && guess.length === word.length)) return null;
  if (guesses.slice(0, -1).includes(word) || outcome(guesses, word) === 'playing') return null;
  return { day, guesses };
}

export function dayKey(day: number): string {
  return new Date(day * 86_400_000).toISOString().slice(0, 10);
}

/** Sends a finished game once. If it fails, the next visit that day tries again. */
export async function reportGame(userId: string, result: GameResult): Promise<void> {
  const scored = pointsFor(result);
  if (scored) await sendPoints(userId, scored.game, result.day, result);
}

export async function sendPoints(userId: string, game: string, day: number, result: object): Promise<void> {
  if (day !== quizDay()) return;
  const key = `portal-points-sent:${userId}:${game}`;
  try {
    if (localStorage.getItem(key) === String(day)) return;
    const res = await fetch('/api/games/points', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result),
      keepalive: true,
    });
    if (res.ok) localStorage.setItem(key, String(day));
  } catch {
    // Offline or storage blocked. The game itself is not affected.
  }
}
