import { describe, expect, it, vi } from 'vitest';
import { saveProfilePhoto } from '@/lib/save-profile-photo';

vi.mock('@/lib/shrink-photo', () => ({ shrinkPhoto: async () => new Blob(['x']) }));

function fake({ uploadError = null as Error | null, rows = [{ id: 'u1' }] } = {}) {
  const update = vi.fn(() => ({ eq: () => ({ select: async () => ({ data: rows, error: null }) }) }));
  const bucket = { upload: async () => ({ error: uploadError }), getPublicUrl: (p: string) => ({ data: { publicUrl: `https://x/avatars/${p}` } }) };
  return { client: { storage: { from: () => bucket }, from: () => ({ update }) } as any, update };
}
const file = new File(['x'], 'me.png', { type: 'image/png' });

describe('saveProfilePhoto', () => {
  it('puts the photo in both columns', async () => {
    const { client, update } = fake();
    const path = await saveProfilePhoto(client, 'u1', file);
    expect(path).toMatch(/^u1\/.+\.jpg$/);
    expect(update).toHaveBeenCalledWith({ avatar_url: path, profile_photo: `https://x/avatars/${path}` });
  });
  it('fails when no profile was changed', async () => {
    await expect(saveProfilePhoto(fake({ rows: [] }).client, 'u1', file)).rejects.toThrow('not saved');
  });
  it('leaves the profile alone when the upload fails', async () => {
    const { client, update } = fake({ uploadError: new Error('too big') });
    await expect(saveProfilePhoto(client, 'u1', file)).rejects.toThrow('too big');
    expect(update).not.toHaveBeenCalled();
  });
});
