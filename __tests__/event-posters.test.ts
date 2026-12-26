import { describe, expect, it } from 'vitest';
import { mergePosters, packPosters, posterPaths } from '@/lib/event-posters';

describe('posters of an event', () => {
  it('reads an old single poster as it was and keeps the order of many', () => {
    expect(posterPaths('event-posters/a.jpg')).toEqual(['event-posters/a.jpg']);
    expect(packPosters(['event-posters/a.jpg'])).toBe('event-posters/a.jpg');
    expect(posterPaths(packPosters(['b', 'a', 'c']))).toEqual(['b', 'a', 'c']);
    expect(posterPaths(null)).toEqual([]);
    expect(packPosters([])).toBeNull();
  });

  it('shows the first poster where only one is expected', () => {
    expect(new URL(`https://x.co/files/${packPosters(['a.jpg', 'b.jpg'])}`).pathname).toBe('/files/a.jpg');
  });

  it('keeps what others added meanwhile and does not bring back what they removed', () => {
    expect(mergePosters(['a', 'b'], ['b', 'a', 'new'], ['a', 'b'])).toEqual(['b', 'a', 'new']);
    expect(mergePosters(['a'], ['a', 'mine'], ['a', 'theirs'])).toEqual(['a', 'mine', 'theirs']);
    expect(mergePosters(['a', 'b'], ['a', 'b', 'new'], ['b'])).toEqual(['b', 'new']);
    expect(mergePosters(['a'], [], ['a'])).toEqual([]);
  });
});
