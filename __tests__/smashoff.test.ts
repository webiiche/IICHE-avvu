import { describe, expect, it } from 'vitest';
import {
  changeEndsNow,
  computeSmashoffStandings,
  formatSmashoffGames,
  isValidSmashoffGame,
  knockoutStage,
  matchSlots,
  matchWinnerGames,
  roundRobinPairs,
  serviceCourt,
  withByeLast,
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
    expect(isValidSmashoffGame(30, 28)).toBe(true);
    expect(isValidSmashoffGame(30, 20)).toBe(false);
    expect(isValidSmashoffGame(25, 20)).toBe(false);
  });

  it('supports shorter games', () => {
    expect(isValidSmashoffGame(15, 8, 15, 21)).toBe(true);
    expect(isValidSmashoffGame(21, 20, 15, 21)).toBe(true);
    expect(isValidSmashoffGame(11, 10, 11, 11)).toBe(true);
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

describe('tournament helpers', () => {
  const base: SmashoffMatch = {
    id: 'm', round: 1, court: null, scheduled_at: null, player1_id: 'a', player2_id: 'b',
    games: [], status: 'live', winner_id: null, points: [0, 0], server: 1,
  };
  const rules = { best_of: 3, game_points: 21 };

  it('pairs everyone once', () => {
    for (const n of [2, 3, 4, 5, 8]) {
      const players = Array.from({ length: n }, (_, i) => i);
      const keys = roundRobinPairs(players).map(([a, b]) => [a, b].sort().join('-'));
      expect(keys.length).toBe((n * (n - 1)) / 2);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it('never books a player on two courts at once', () => {
    const pairs = roundRobinPairs([1, 2, 3, 4, 5]);
    const slots = matchSlots(pairs, 2);
    expect(slots.flat().length).toBe(pairs.length);
    for (const slot of slots) {
      expect(slot.length).toBeLessThanOrEqual(2);
      expect(new Set(slot.flat()).size).toBe(slot.length * 2);
    }
  });

  it('gives a bye to someone who has not had one', () => {
    expect(withByeLast(['a', 'b', 'c'], new Set(['c']))).toEqual(['a', 'c', 'b']);
    expect(withByeLast(['a', 'b'], new Set(['b']))).toEqual(['a', 'b']);
    expect(withByeLast(['a'], new Set(['a']))).toEqual(['a']);
  });

  it('names the knockout stage', () => {
    expect([2, 3, 4, 5, 8, 9].map(knockoutStage)).toEqual(['final', 'semifinal', 'semifinal', 'quarterfinal', 'quarterfinal', 'knockout']);
  });

  it('serves from the right on even and the left on odd', () => {
    expect(serviceCourt({ server: 1, points: [4, 7] })).toBe('right');
    expect(serviceCourt({ server: 2, points: [4, 7] })).toBe('left');
    expect(serviceCourt({ server: null, points: [0, 0] })).toBeNull();
  });

  it('changes ends after a game and at 11 in the deciding game', () => {
    expect(changeEndsNow(base, rules)).toBe(false);
    expect(changeEndsNow({ ...base, games: [[21, 10]] }, rules)).toBe(true);
    expect(changeEndsNow({ ...base, games: [[21, 10]], points: [11, 5] }, rules)).toBe(false);
    const third = { ...base, games: [[21, 10], [10, 21]] as [number, number][] };
    expect(changeEndsNow({ ...third, points: [11, 5] }, rules)).toBe(true);
    expect(changeEndsNow({ ...third, points: [11, 6], server: 2 }, rules)).toBe(false);
  });

  it('counts only group matches once there is a group stage, and counts walkovers', () => {
    const players: SmashoffPlayer[] = [{ id: 'a', name: 'A', status: 'approved' }, { id: 'b', name: 'B', status: 'approved' }];
    const table = computeSmashoffStandings(players, [
      { ...base, stage: 'group', status: 'completed', winner_id: 'b', end_reason: 'walkover' },
      { ...base, stage: 'final', status: 'completed', winner_id: 'a', games: [[21, 3], [21, 3]] },
    ], { win: 3, loss: 1 });
    expect(table.map((r) => [r.name, r.played, r.points])).toEqual([['B', 1, 3], ['A', 1, 1]]);
  });
});
