import { describe, expect, it } from 'vitest';
import { meetingRoleForProfile, normalizeMeetingRoleLabel } from '@/lib/meeting-role';

describe('meeting room badges', () => {
  it('labels members by society', () => {
    expect(meetingRoleForProfile({ society: 'aiche' })).toBe('AIChE Executive');
    expect(meetingRoleForProfile({ society: 'iiche' })).toBe('IIChE Associate');
  });

  it('keeps faculty and real office bearers', () => {
    expect(meetingRoleForProfile({ society: 'aiche', executive_role: 'secretary' })).toBe('Office bearer');
    expect(meetingRoleForProfile({ is_faculty: true })).toBe('Faculty');
    expect(meetingRoleForProfile(null)).toBeNull();
  });

  it('does not turn an AIChE executive into an office bearer', () => {
    for (const label of ['AIChE Executive', 'IIChE Associate', 'Office bearer', 'Faculty', 'Admin', 'Guest']) {
      expect(normalizeMeetingRoleLabel(label)).toBe(label);
    }
    expect(normalizeMeetingRoleLabel('co_head')).toBe('IIChE Associate');
    expect(normalizeMeetingRoleLabel('Co-Head')).toBe('IIChE Associate');
    expect(normalizeMeetingRoleLabel('head')).toBe('AIChE Executive');
    expect(normalizeMeetingRoleLabel('')).toBeNull();
  });
});
