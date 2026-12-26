import { quizDay } from '@/lib/cheme-quiz';
import { ALL_WORDS } from '@/lib/ladder-words';
import { ladderFor, ladderPoints, oneLetterApart, shortestPath } from '@/lib/word-ladder';

const LONGEST = 60;

/** For the server: checks every step of a ladder that a browser sent, and works out its points. */
export function readLadder(body: unknown, today: number = quizDay()): { day: number; points: number } | null {
  const { day, path, hints } = (body ?? {}) as { day?: unknown; path?: unknown; hints?: unknown };
  if (typeof day !== 'number' || (day !== today && day !== today - 1)) return null;
  if (!Array.isArray(path) || path.length < 2 || path.length > LONGEST || !Number.isInteger(hints) || Number(hints) < 0) return null;
  const { from, to } = ladderFor(day);
  if (path[0] !== from || path[path.length - 1] !== to) return null;
  if (!path.every((word, i) => typeof word === 'string' && ALL_WORDS.has(word) && (i === 0 || oneLetterApart(path[i - 1], word)))) return null;
  const shortest = shortestPath(from, to, ALL_WORDS);
  return shortest && { day, points: ladderPoints(path.length - 1, shortest.length - 1, Number(hints)) };
}
