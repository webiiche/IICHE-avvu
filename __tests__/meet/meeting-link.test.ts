import { describe, expect, it } from 'vitest';
import { joinLabel, linkPlatform, portalRoomIdOf, readPastedLink } from '@/lib/meeting-link';
import { isMeetingLive, isPortalRoom } from '@/lib/meeting-report';

describe('meeting links', () => {
  it('knows portal rooms from outside links, also when an outside link contains /meet/', () => {
    expect(portalRoomIdOf('https://www.iicheavvu.in/meet/V1StGXR8_Z5jdHi6B-myT')).toBe('V1StGXR8_Z5jdHi6B-myT');
    expect(portalRoomIdOf('/meet/V1StGXR8_Z5jdHi6B-myT')).toBe('V1StGXR8_Z5jdHi6B-myT');
    expect(portalRoomIdOf('https://teams.live.com/meet/9312345678901')).toBeNull();
    expect(portalRoomIdOf('https://meet.google.com/abc-defg-hij')).toBeNull();
    expect(portalRoomIdOf(null)).toBeNull();
  });

  it('names the service', () => {
    expect(linkPlatform('https://www.iicheavvu.in/meet/abc')).toBe('internal_portal');
    expect(linkPlatform('https://meet.google.com/abc-defg-hij')).toBe('google_meet');
    expect(linkPlatform('https://us02web.zoom.us/j/123?pwd=x')).toBe('zoom');
    expect(linkPlatform('https://teams.live.com/meet/931')).toBe('microsoft_teams');
    expect(linkPlatform('https://notzoom.us.example.com/j/1')).toBe('other');
  });

  it('reads a link, a link without https and a whole invitation', () => {
    const meet = { link: 'https://meet.google.com/abc-defg-hij' };
    expect(readPastedLink('  https://meet.google.com/abc-defg-hij ')).toEqual(meet);
    expect(readPastedLink('meet.google.com/abc-defg-hij')).toEqual(meet);
    expect(readPastedLink('Join us\nVideo call link: https://meet.google.com/abc-defg-hij.\nOr dial +91')).toEqual(meet);
  });

  it('reads every kind of Teams link, and the join link of a whole invitation', () => {
    const long = 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_Abc%40thread.v2/0?context=%7b%22Tid%22%3a%221%22%2c%22Oid%22%3a%222%22%7d';
    const short = 'https://teams.microsoft.com/meet/4421234567890?p=aBcDeF123';
    for (const link of [long, short, 'https://teams.live.com/meet/9312345678901?p=x', 'https://teams.cloud.microsoft/meet/1?p=x']) {
      expect(readPastedLink(link)).toEqual({ link });
      expect(linkPlatform(link)).toBe('microsoft_teams');
      expect(portalRoomIdOf(link)).toBeNull();
      expect(joinLabel(link)).toBe('Join on Teams');
    }
    const invitation = (join: string) => `Microsoft Teams Need help?<https://aka.ms/JoinTeamsMeeting?omkt=en-US>\nJoin the meeting now<${join}>\nMeeting ID: 442 123\nFor organizers: Meeting options<https://teams.microsoft.com/meetingOptions/?x=1>`;
    expect(readPastedLink(invitation(long))).toEqual({ link: long });
    expect(readPastedLink(invitation(short).replace(/\n/g, ''))).toEqual({ link: short });
    expect(readPastedLink(`https://ind01.safelinks.protection.outlook.com/?url=${encodeURIComponent(short)}&data=05`)).toEqual({ link: short });
    expect(readPastedLink(`https://ind01.safelinks.protection.outlook.com/?url=${encodeURIComponent('javascript:alert(1)')}`)).toHaveProperty('error');
    expect(joinLabel('https://example.com/x')).toBe('Join');
  });

  it('refuses text, unsafe links and portal rooms', () => {
    for (const bad of ['', 'hello', 'javascript:alert(1)', 'http://meet.google.com/abc', 'data:text/html,x', 'https://localhost/x', undefined, 5]) {
      expect(readPastedLink(bad)).toHaveProperty('error');
    }
    expect(readPastedLink('https://www.iicheavvu.in/meet/abcdefghijkl')).toHaveProperty('error');
  });

  it('shows an outside meeting as live during its time', () => {
    const meeting = { meeting_date: '2026-12-28T10:00:00Z', duration: 60, meeting_link: 'https://teams.live.com/meet/931' };
    expect(isPortalRoom(meeting)).toBe(false);
    expect(isMeetingLive(meeting, 0, Date.parse('2026-12-28T10:30:00Z'))).toBe(true);
  });
});
