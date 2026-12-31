import { describe, expect, it } from 'vitest';
import type { IndexedPhoto } from '@/lib/face-match';
import { guestFolders, guestPhotos, isChildrenFolder, readCode, showCode } from '@/lib/photo-links';

const at = (folder: string): IndexedPhoto => ({ id: folder, web: '', thumb: '', name: '', folder, faces: [] });
const photos = [at(''), at('Kick Off'), at('Kick Off / Day 2'), at('Kick Off 2'), at('Kick Off / K-12 visit'), at('K12 / Lab')];

describe('guest photo links', () => {
  it.each(['K-12', 'k12 outreach', 'K 12', 'K_12_Visit', 'K–12', 'K to 12', 'School visit', 'Government_School', 'Events / Kids day', "Children's Day"])('keeps %s closed', (name) => {
    expect(isChildrenFolder(name)).toBe(true);
  });
  it.each(['Kick Off', 'Smash Off 2026-12-12', 'School of Engineering day', 'Week 12', 'Kick 120', 'Kidney talk'])('allows %s', (name) => {
    expect(isChildrenFolder(name)).toBe(false);
  });
  it('opens only the chosen folder and what is inside it, without the K-12 part', () => {
    expect(guestPhotos(photos, 'Kick Off').map((p) => p.folder)).toEqual(['Kick Off', 'Kick Off / Day 2']);
    expect(guestPhotos(photos, 'K12')).toEqual([]);
    expect(guestPhotos(photos, '')).toEqual([]);
  });
  it('offers folders with their number of photos', () => {
    expect(guestFolders(photos)).toEqual({
      open: [{ folder: 'Kick Off', photos: 2 }, { folder: 'Kick Off / Day 2', photos: 1 }, { folder: 'Kick Off 2', photos: 1 }],
      closed: ['K12', 'K12 / Lab', 'Kick Off / K-12 visit'],
    });
  });
  it('reads a code however it is typed', () => {
    expect(readCode(` ${showCode('ABCD2345').toLowerCase()} `)).toBe('ABCD2345');
    for (const bad of ['ABCD234', 'ABCD2340', 'ABCD23456', '', null, 12345678]) expect(readCode(bad)).toBeNull();
  });
});
