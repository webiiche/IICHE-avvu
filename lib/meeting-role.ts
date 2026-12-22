import { societyLabel } from '@/lib/chapter';

/** Badge in the meeting room: faculty and real office bearers keep theirs; everyone else follows their society. */
export function meetingRoleForProfile(profile?: {
  society?: string | null;
  executive_role?: string | null;
  is_faculty?: boolean | null;
} | null): string | null {
  if (!profile) return null;
  if (profile.executive_role?.trim()) return 'Office bearer';
  if (profile.is_faculty) return 'Faculty';
  return societyLabel(profile.society);
}

/** Align role strings sent by other people's browsers with the badges the room can show. */
export function normalizeMeetingRoleLabel(raw: string | null | undefined): string | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const lower = s.toLowerCase().replace(/[_-]/g, ' ');
  if (lower === 'guest') return 'Guest';
  // Before the office bearer check: "AIChE Executive" is a member, not an office bearer.
  if (lower === 'head' || lower === 'aiche executive') return 'AIChE Executive';
  if (lower === 'co head' || lower === 'cohead' || lower === 'iiche associate') return 'IIChE Associate';
  if (lower.includes('executive') || lower.includes('office bearer')) return 'Office bearer';
  if (lower.includes('faculty')) return 'Faculty';
  if (lower.includes('admin')) return 'Admin';
  return s;
}
