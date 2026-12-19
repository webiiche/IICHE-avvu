import { describe, expect, it } from 'vitest';
import {
  computeSmashoffStandings,
  formatSmashoffGames,
  isValidSmashoffGame,
  matchWinnerGames,
  type SmashoffMatch,
  type SmashoffPlayer,
} from '@/lib/smashoff';

describe('badminton game rules', () => {
  it('accepts a normal 21-point win', () => {
    expect(isValidSmashoffGame(21, 15)).toBe(true);
    expect(isValidSmashoffGame(15, 21)).toBe(true);
  });

  it('requires a 2-point lead after 20-20', () => {
    expect(isValidSmashoffGame(21, 20)).toBe(false);
    expect(isValidSmashoffGame(22, 20)).toBe(true);
    expect(isValidSmashoffGame(23, 22)).toBe(false);
  });

  it('caps the game at 30', () => {
    expect(isValidSmashoffGame(30, 29)).toBe(true);
    expect(isValidSmashoffGame(31, 29)).toBe(false);
    expect(isValidSmashoffGame(30, 20)).toBe(true);
  });

  it('rejects unfinished or impossible scores', () => {
    expect(isValidSmashoffGame(15, 10)).toBe(false);
    expect(isValidSmashoffGame(-1, 21)).toBe(false);
    expect(isValidSmashoffGame(21.5, 15)).toBe(false);
  });
});

describe('match winner (best of 3)', () => {
  it('needs two games', () => {
    expect(matchWinnerGames([[21, 15]])).toEqual({ games1: 1, games2: 0, winner: null });
    expect(matchWinnerGames([[21, 15], [21, 10]])).toEqual({ games1: 2, games2: 0, winner: 1 });
    expect(matchWinnerGames([[21, 15], [18, 21], [21, 10]])).toEqual({ games1: 2, games2: 1, winner: 1 });
    expect(matchWinnerGames([[15, 21], [10, 21]])).toEqual({ games1: 0, games2: 2, winner: 2 });
  });
});

describe('standings', () => {
  const players: SmashoffPlayer[] = [
    { id: 'a', name: 'Asha', phone: null, status: 'approved' },
    { id: 'b', name: 'Bina', phone: null, status: 'approved' },
    { id: 'c', name: 'Chitra', phone: null, status: 'pending' },
  ];
  const matches: SmashoffMatch[] = [
    {
      id: 'm1',
      round: 1,
      court: null,
      scheduled_at: null,
      player1_id: 'a',
      player2_id: 'b',
      games: [
        [21, 15],
        [21, 18],
      ],
      status: 'completed',
      winner_id: 'a',
    },
    {
      id: 'm2',
      round: 1,
      court: null,
      scheduled_at: null,
      player1_id: 'b',
      player2_id: 'c',
      games: [],
      status: 'scheduled',
      winner_id: null,
    },
  ];

  it('counts only completed matches between approved players', () => {
    const table = computeSmashoffStandings(players, matches);
    expect(table.map((s) => s.name)).toEqual(['Asha', 'Bina']);
    expect(table[0]).toMatchObject({ played: 1, won: 1, lost: 0, points: 2, gamesFor: 2, gamesAgainst: 0 });
    expect(table[1]).toMatchObject({ played: 1, won: 0, lost: 1, points: 0 });
  });

  it('formats game scores', () => {
    expect(formatSmashoffGames([[21, 15], [18, 21], [21, 10]])).toBe('21-15, 18-21, 21-10');
    expect(formatSmashoffGames([])).toBe('—');
  });
});
