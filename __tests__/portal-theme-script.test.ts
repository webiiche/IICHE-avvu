import { afterEach, describe, expect, it, vi } from 'vitest';
import { portalThemeScript } from '@/lib/portal-theme-script';

/** Runs the theme script as a browser would and reports what the page looks like. */
function run({ path = '/', cookie = '', date = '2026-12-24T10:00:00Z', stored = {} as Record<string, string> }) {
  vi.useFakeTimers({ now: new Date(date) });
  const attrs: Record<string, string> = {};
  const localStorage = {
    getItem: (k: string) => stored[k] ?? null,
    setItem: (k: string, v: string) => void (stored[k] = v),
    removeItem: (k: string) => void delete stored[k],
  };
  const documentElement = {
    setAttribute: (k: string, v: string) => void (attrs[k] = v),
    removeAttribute: (k: string) => void delete attrs[k],
  };
  new Function('window', 'document', 'location', 'localStorage', portalThemeScript)({}, { cookie, documentElement }, { pathname: path }, localStorage);
  return { christmas: attrs['data-christmas'] === 'true', newYear: attrs['data-newyear'] === 'true', festival: attrs['data-festival'], theme: attrs['data-portal-theme'], stored };
}

const member = 'a=1; sb-abc-auth-token.0=base64-x; sb-abc-auth-token.1=y';

describe('portal theme', () => {
  afterEach(() => vi.useRealTimers());

  it('shows Christmas to signed-in members only', () => {
    expect(run({ path: '/dashboard', cookie: member }).christmas).toBe(true);
    expect(run({ path: '/', cookie: 'sb-abc-auth-token=base64-x' }).christmas).toBe(true);
    expect(run({ path: '/' }).christmas).toBe(false);
    expect(run({ path: '/login', cookie: member }).christmas).toBe(false);
    expect(run({ path: '/dashboard', cookie: `${member}; portal-demo=1` }).christmas).toBe(false);
    expect(run({ path: '/', cookie: 'sb-abc-auth-token-code-verifier=x; sb-abc-auth-token=' }).christmas).toBe(false);
  });

  it('keeps Kickoff and Smash Off pages normal, also for members', () => {
    for (const path of ['/kickoff', '/kickoff/schedule', '/smashoff', '/smashoff/me', '/dashboard/kickoff', '/dashboard/smashoff']) {
      expect(run({ path, cookie: member }).christmas).toBe(false);
    }
    expect(run({ path: '/dashboard/events', cookie: member }).christmas).toBe(true);
  });

  it('keeps a form being filled in normal, but not the form lists', () => {
    const id = '0a1b2c3d-0000-4000-8000-00000000000f';
    for (const path of ['/forms/' + id, '/dashboard/forms/' + id]) expect(run({ path, cookie: member }).christmas).toBe(false);
    for (const path of ['/dashboard/forms', '/dashboard/forms/create', '/dashboard/forms/' + id + '/responses']) {
      expect(run({ path, cookie: member }).christmas).toBe(true);
    }
  });

  it('ends after 25 December in India', () => {
    expect(run({ cookie: member, date: '2026-12-25T18:29:00Z' }).christmas).toBe(true);
    expect(run({ cookie: member, date: '2026-12-25T18:31:00Z' }).christmas).toBe(false);
  });

  it('gives back the saved light theme after signing out', () => {
    const stored = { 'portal-theme': 'light-gradient' };
    expect(run({ cookie: member, stored }).theme).toBe('dark');
    expect(run({ stored }).theme).toBe('light');
    expect(stored).toEqual({ 'portal-theme': 'light-gradient' });
  });

  it('shows New Year from 26 December to 7 January in India, to members only', () => {
    const at = (date: string, cookie = member) => run({ path: '/dashboard', cookie, date });
    expect(at('2026-12-25T18:29:00Z').newYear).toBe(false);
    expect(at('2026-12-25T18:31:00Z')).toMatchObject({ newYear: true, christmas: false });
    expect(at('2027-01-01T06:00:00Z').newYear).toBe(true);
    expect(at('2027-01-07T18:29:00Z').newYear).toBe(true);
    expect(at('2027-01-07T18:31:00Z').newYear).toBe(false);
    expect(at('2027-12-28T06:00:00Z').newYear).toBe(false);
    expect(at('2027-01-01T06:00:00Z', '').newYear).toBe(false);
    expect(run({ path: '/kickoff', cookie: member, date: '2027-01-01T06:00:00Z' }).newYear).toBe(false);
  });

  it('shows festivals on their days in India, to members only, and keeps the light theme', () => {
    const at = (date: string, cookie = member, path = '/dashboard') => run({ path, cookie, date, stored: { 'portal-theme': 'light-gradient' } });
    expect(at('2027-01-13T18:29:00Z').festival).toBeUndefined();
    expect(at('2027-01-13T18:31:00Z')).toMatchObject({ festival: 'pongal', theme: 'light', newYear: false });
    expect(at('2027-01-17T18:29:00Z').festival).toBe('pongal');
    expect(at('2027-01-17T18:31:00Z').festival).toBeUndefined();
    expect(at('2027-10-29T06:00:00Z').festival).toBe('diwali');
    expect(at('2027-01-15T06:00:00Z', '').festival).toBeUndefined();
    expect(at('2027-01-15T06:00:00Z', member, '/kickoff').festival).toBeUndefined();
    expect(at('2026-12-28T06:00:00Z').festival).toBeUndefined();
  });

  it('shows New Year and festivals to visitors on the home page only', () => {
    expect(run({ path: '/', date: '2026-12-28T06:00:00Z' }).newYear).toBe(true);
    expect(run({ path: '/', date: '2027-01-15T06:00:00Z' }).festival).toBe('pongal');
    for (const path of ['/login', '/events', '/play']) expect(run({ path, date: '2027-01-15T06:00:00Z' }).festival).toBeUndefined();
  });

  it('keeps the saved light theme through Christmas and New Year', () => {
    const stored = { 'portal-theme': 'light-gradient' };
    expect(run({ cookie: member, stored }).theme).toBe('dark');
    expect(run({ cookie: member, stored, date: '2026-12-28T06:00:00Z' }).theme).toBe('dark');
    expect(run({ cookie: member, stored, date: '2027-01-08T06:00:00Z' }).theme).toBe('light');
    expect(stored).toEqual({ 'portal-theme': 'light-gradient' });
  });
});
