import type { createClient } from '@/lib/supabase/client';
import { refreshWebsite } from '@/lib/refresh-website';
import { shrinkPhoto } from '@/lib/shrink-photo';

/** For the file picker. iPhones turn their own format into JPG when these are asked for. */
export const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';

/**
 * Uploads a member's photo and puts it on their profile. It gives back the path only when the database confirms the
 * change, because an update that the rules refuse changes nothing and reports no error.
 */
export async function saveProfilePhoto(supabase: ReturnType<typeof createClient>, userId: string, file: File): Promise<string> {
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error: uploadError } = await supabase.storage.from('avatars').upload(path, await shrinkPhoto(file, 1200), { contentType: 'image/jpeg' });
  if (uploadError) throw uploadError;
  // Both columns, because some pages read one and some the other.
  const publicUrl = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
  const { data, error } = await (supabase as any).from('profiles').update({ avatar_url: path, profile_photo: publicUrl }).eq('id', userId).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('The photo was not saved. Please log in again and retry.');
  await refreshWebsite();
  return path;
}
