import { describe, expect, it } from 'vitest';
import { CHOICES, PROBLEMS, TOPICS, isRight, questionSet, readNumber, score } from '@/lib/gate';

/** The first set of numbers of every problem, worked out separately. */
const FIRST = [
  10.47619, 875, 40, 1.72885, 12500, 8, 0.109, 1.635, 500, 64.87159, 177.77778, 6.88905, 1.91667, 8.78463, 0.42857, 0.45,
  150, 91.62907, 1.67754, 100, 63.21206, 0.66667, 1.8, 15.15717, 1.19102, 1.5, 0.83333, 0.53571,
];

describe('GATE practice', () => {
  it('gives the answers worked out separately', () => {
    const got = PROBLEMS.map((problem) => problem(() => 0));
    expect(got).toHaveLength(FIRST.length);
    got.forEach((item, i) => expect(Math.abs(item.answer / FIRST[i] - 1), `${i}: ${item.q} = ${item.answer}`).toBeLessThan(0.0005));
  });

  it('always makes sensible numbers', () => {
    for (let i = 0; i < 300; i++) {
      for (const problem of PROBLEMS) {
        const item = problem(Math.random);
        expect(Number.isFinite(item.answer) && item.answer > 0, item.q).toBe(true);
        expect(item.q).not.toMatch(/\d\.\d{4,}|NaN|undefined/);
        expect(isRight(item, +item.answer.toFixed(item.digits))).toBe(true);
      }
    }
  });

  it('has four different options and covers every topic', () => {
    for (const [, q, options, why] of CHOICES) {
      expect(new Set(options).size, q).toBe(4);
      expect(why.length).toBeGreaterThan(10);
    }
    expect(new Set(CHOICES.map(([, q]) => q)).size).toBe(CHOICES.length);
    for (const topic of Object.keys(TOPICS)) expect(CHOICES.filter(([own]) => own === topic).length).toBeGreaterThan(3);
  });

  it('makes sets without repeats', () => {
    const set = questionSet(10, null);
    expect(set).toHaveLength(10);
    expect(new Set(set.map((item) => item.q)).size).toBe(10);
    expect(questionSet(10, 'heat').every((item) => item.topic === 'heat')).toBe(true);
    for (const item of questionSet(60, null)) if (item.kind === 'choice') expect(CHOICES.find(([, q]) => q === item.q)![2][0]).toBe(item.options[item.right]);
  });

  it('reads numbers and marks like GATE', () => {
    expect([' 1,250.5', '-3', '1e3', '.5'].map(readNumber)).toEqual([1250.5, -3, 1000, 0.5]);
    expect(['', 'abc', '1.2.3', '5 kW'].map(readNumber)).toEqual([NaN, NaN, NaN, NaN]);
    const [choice, number] = questionSet(2, null);
    if (choice.kind !== 'choice' || number.kind !== 'number') throw new Error('Expected one of each');
    expect(score([{ question: choice, given: choice.right }, { question: choice, given: (choice.right + 1) % 4 }, { question: number, given: number.answer * 2 }, { question: number, given: null }]))
      .toEqual({ marks: 0.67, right: 1, wrong: 2, skipped: 1 });
  });
});
