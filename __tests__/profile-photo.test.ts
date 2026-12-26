import { describe, expect, it } from 'vitest';
import { photoSources } from '@/lib/profile-photo';

const at = (avatar: string | null, photo: string | null = null) => photoSources(avatar, photo, (bucket, path) => `https://db/${bucket}/${path}`);

describe('photos of people on the website', () => {
  it('finds a photo in either bucket', () => {
    expect(at('u1/a.jpg')).toEqual(['https://db/avatars/u1/a.jpg']);
    expect(at('profile-photos/u1-5.jpg')).toEqual(['https://db/profile-photos/profile-photos/u1-5.jpg']);
  });
  it('uses the second photo when the first is missing or cannot be shown', () => {
    expect(at(null, 'https://db/x.png')).toEqual(['https://db/x.png']);
    expect(at('u1/a.HEIC', 'https://db/x.png')).toEqual(['https://db/x.png']);
    expect(at('u1/a.jpg', 'https://db/x.png')).toEqual(['https://db/avatars/u1/a.jpg', 'https://db/x.png']);
    expect(at('u1/a.jpg', 'https://db/avatars/u1/a.jpg')).toHaveLength(1);
  });
  it('gives nothing when there is no usable photo', () => {
    expect(at(null)).toEqual([]);
    expect(at(' ', 'javascript:alert(1)')).toEqual([]);
  });
});
