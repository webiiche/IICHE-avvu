/** Demo / try-the-portal mode — explore UI with no real org data. */

export const DEMO_EMAIL = 'demo@iiche-avvu.local';
export const DEMO_USERNAME = 'demo';
export const DEMO_NAME = 'Demo Visitor';
export const DEMO_FLAG_COOKIE = 'portal-demo';
export const DEMO_FLAG_LS = 'portal-demo';

/**
 * The demo password must come from the DEMO_PASSWORD env var (server-side only,
 * e.g. Vercel env). Never hardcode a fallback: this repo is public and the demo
 * login endpoint returns these credentials to any caller by design, so a
 * committed default is a known credential for anyone. Server-side demo blocks
 * (middleware + route guards + RLS migration 343) keep the account read-only
 * even though the password is handed out at demo login.
 */
export function getDemoPassword(): string {
  const password = process.env.DEMO_PASSWORD || '';
  if (!password) {
    throw new Error('Demo login is not configured: set DEMO_PASSWORD in the server environment');
  }
  return password;
}

export function isDemoEmail(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === DEMO_EMAIL;
}

export function isDemoModeClient(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (localStorage.getItem(DEMO_FLAG_LS) === '1') return true;
  } catch {
    /* ignore */
  }
  try {
    return document.cookie.split(';').some((c) => c.trim().startsWith(`${DEMO_FLAG_COOKIE}=1`));
  } catch {
    return false;
  }
}

export function setDemoFlagClient(on: boolean) {
  if (typeof window === 'undefined') return;
  try {
    if (on) localStorage.setItem(DEMO_FLAG_LS, '1');
    else localStorage.removeItem(DEMO_FLAG_LS);
  } catch {
    /* ignore */
  }
  try {
    document.cookie = on
      ? `${DEMO_FLAG_COOKIE}=1; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`
      : `${DEMO_FLAG_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
  } catch {
    /* ignore */
  }
}

/** Tables the demo account may still read (own profile / branding only). */
export const DEMO_READ_ALLOWLIST = new Set([
  'profiles',
  'logo_settings',
  'portal_logos',
  'logos',
  'app_settings',
  'site_settings',
]);

export function emailFromBearer(headers?: HeadersInit | null): string | null {
  if (!headers) return null;
  try {
    const h = headers instanceof Headers ? headers : new Headers(headers as HeadersInit);
    const auth = h.get('Authorization') || h.get('authorization');
    if (!auth?.toLowerCase().startsWith('bearer ')) return null;
    const token = auth.slice(7).trim();
    const part = token.split('.')[1];
    if (!part) return null;
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof json.email === 'string' ? json.email : null;
  } catch {
    return null;
  }
}
