import { describe, expect, it } from 'vitest';
import { recallPage, rememberPage } from '@/lib/page-memory';

describe('page memory', () => {
  it('returns the last value for the same member only', () => {
    rememberPage('forms', 'a', [1]);
    rememberPage('forms', 'a', [2]);
    expect(recallPage('forms', 'a')).toEqual([2]);
    expect(recallPage('forms', 'b')).toBeNull();
    expect(recallPage('accounts', 'a')).toBeNull();
  });
});
