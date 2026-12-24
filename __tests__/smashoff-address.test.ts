import { describe, expect, it } from 'vitest';
import { smashoffPath } from '@/lib/smashoff';

describe('Smash Off addresses', () => {
  it('stay the same on the portal', () => expect(smashoffPath('/smashoff/players', false)).toBe('/smashoff/players'));
  it('are short on smashoff.iicheavvu.in', () => {
    expect(smashoffPath('/smashoff', true)).toBe('/');
    expect(smashoffPath('/smashoff/players', true)).toBe('/players');
  });
});
