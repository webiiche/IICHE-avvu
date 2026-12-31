import type { IndexedPhoto } from '@/lib/face-match';

/** Guest links for Find my photos. Each link opens the photos of one event folder. */

/** Folders with one of these words in their name, or inside such a folder, are never open to guests: they can show children. */
const CHILDREN = /\bk\W*(?:to\W*)?12(?!\d)|\bschools?\b(?!\s+of\b)|\bchild(?:ren)?\b|\bkids?\b/i;

export function isChildrenFolder(folder: string): boolean {
  return CHILDREN.test(folder.replace(/_/g, ' '));
}

export function guestPhotos(photos: IndexedPhoto[], folder: string): IndexedPhoto[] {
  if (!folder) return [];
  return photos.filter((photo) => (photo.folder === folder || photo.folder.startsWith(`${folder} / `)) && !isChildrenFolder(photo.folder));
}

export type GuestFolder = { folder: string; photos: number };

/** Every folder a link can be made for, with the folders above it. Photos outside any folder cannot be shared. */
export function guestFolders(photos: IndexedPhoto[]): { open: GuestFolder[]; closed: string[] } {
  const names = new Set<string>();
  for (const { folder } of photos) {
    const parts = folder ? folder.split(' / ') : [];
    parts.forEach((_, i) => names.add(parts.slice(0, i + 1).join(' / ')));
  }
  const all = Array.from(names).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  return {
    open: all.map((folder) => ({ folder, photos: guestPhotos(photos, folder).length })).filter((item) => item.photos > 0),
    closed: all.filter(isChildrenFolder),
  };
}

/** No 0, O, 1, I or L, which look alike on a poster. */
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 8;

export function readCode(typed: unknown): string | null {
  const code = typeof typed === 'string' ? typed.toUpperCase().replace(/[\s-]/g, '') : '';
  return code.length === CODE_LENGTH && Array.from(code).every((letter) => CODE_LETTERS.includes(letter)) ? code : null;
}

export function showCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export function guestPath(code: string): string {
  return `/photos/find?code=${code}`;
}
