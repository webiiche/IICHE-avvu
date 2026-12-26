/** Browsers cannot show raw camera files, and most cannot show iPhone ones. */
const UNSHOWABLE = /\.(dng|heic|heif|cr2|nef|arw|tiff?)(\?|$)/i;

/**
 * Every address where a person's photo may be, best first. The profile page of a member saves avatar_url only.
 * Admins save profile_photo too, and the photo window in the users table keeps its files in another bucket.
 */
export function photoSources(avatar: string | null | undefined, profilePhoto: string | null | undefined, publicUrl: (bucket: string, path: string) => string): string[] {
  const urls = [avatar, profilePhoto].map((raw) => {
    const path = String(raw ?? '').trim().replace(/^\/+/, '');
    if (!path || UNSHOWABLE.test(path)) return null;
    if (/^https?:\/\//i.test(path)) return path.replace(/^http:/i, 'https:');
    if (/^[a-z]+:/i.test(path)) return null;
    return publicUrl(path.startsWith('profile-photos/') ? 'profile-photos' : 'avatars', path);
  });
  return [...new Set(urls.filter((url): url is string => !!url))];
}
