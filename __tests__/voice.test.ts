import { describe, expect, it } from 'vitest';
import { listenProblem, spokenParts } from '@/lib/voice';

describe('spoken replies', () => {
  it('leaves out symbols, addresses and tables', () => {
    const said = spokenParts('## Meetings\n**Two** meetings today 🎉\n- See https://x.test/a\n- [Open it](/dashboard/meetings)\n\n| A | B |\n|---|---|\n| 1 | 2 |').join(' ');
    expect(said).toBe('Meetings. Two meetings today. See the link on the screen. Open it. The table is on the screen.');
  });

  it('keeps decimals together and splits into short parts', () => {
    expect(spokenParts('Pi is 3.14 here. Next one!')).toEqual(['Pi is 3.14 here.', 'Next one!']);
    expect(Math.max(...spokenParts('word '.repeat(120)).map((p) => p.length))).toBeLessThanOrEqual(181);
  });

  it('stops long answers early', () => {
    const parts = spokenParts('This is one sentence of the answer. '.repeat(100));
    expect(parts[parts.length - 1]).toBe('The rest is on the screen.');
    expect(parts.join(' ').length).toBeLessThan(800);
  });

  it('explains problems, but not when the member stopped it', () => {
    expect(listenProblem('aborted')).toBe('');
    expect(listenProblem('not-allowed')).toContain('blocked');
  });
});
