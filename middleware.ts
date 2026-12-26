import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isDemoEmail } from '@/lib/demo';

type ProfileGate = {
  hiring_portal_only?: boolean | null;
  approved?: boolean | null;
  role?: string | null;
};

const AUTH_BUDGET_MS = 2500;
const GATE_COOKIE = 'iiche_gate';
const GATE_MAX_AGE = 60 * 10;

// API write routes the public demo account may still call: starting a demo
// visit, and signing out. Every other /api mutation with a demo session is
// rejected here (server-side), not just by the browser demo fetch wrapper.
const DEMO_WRITE_EXEMPT = new Set(['/api/demo/login', '/api/auth/signout']);

function rememberGate(response: NextResponse, userId: string) {
  response.cookies.set(GATE_COOKIE, userId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: GATE_MAX_AGE,
  });
  return response;
}

function withBudget<T>(promise: Promise<T>, ms = AUTH_BUDGET_MS): Promise<T | null> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, ms);
    promise
      .then((value) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(value);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(null);
        }
      });
  });
}

function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some((c) => {
    const n = c.name;
    return n.includes('auth-token') || (n.startsWith('sb-') && n.includes('auth'));
  });
}

function needsAuthGate(path: string): boolean {
  if (path === '/forms' || path.startsWith('/forms/')) return false;
  if (path === '/chat/manifest.webmanifest') return false;
  if (path === '/login' || path.startsWith('/account-pending')) return true;
  if (path.startsWith('/dashboard') || path.startsWith('/chat') || path.startsWith('/admin')) {
    return true;
  }
  return false;
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Demo write guard: the demo login is public, so a demo session must not be
  // able to mutate anything through ANY /api route (including service-role
  // backed ones the browser wrapper cannot see). Reads stay untouched: the
  // demo UI's own data restrictions handle those, and pages need them to load.
  // Only runs for cookie-bearing writes; unauthenticated calls keep their
  // existing route-level handling, and a timed-out check fails open to the
  // route's own auth + demo guards.
  const isApiWrite =
    path.startsWith('/api/') &&
    !['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
    !DEMO_WRITE_EXEMPT.has(path);
  if (isApiWrite && hasSupabaseAuthCookie(request)) {
    try {
      if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
        const demoCheckClient = createServerClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
          {
            cookies: {
              get(name: string) {
                return request.cookies.get(name)?.value;
              },
              set() {},
              remove() {},
            },
          },
        );
        const verified = await withBudget(demoCheckClient.auth.getUser());
        const demoUser = verified?.data.user ?? null;
        if (demoUser && isDemoEmail(demoUser.email)) {
          return NextResponse.json(
            { error: 'Forbidden: the demo account is read-only' },
            { status: 403 },
          );
        }
      }
    } catch {
      // Fail open to the route handler's own auth checks.
    }
  }

  // Public form fill: never touch Auth / profiles (avoids Edge stampede + 504).
  if (path === '/forms' || path.startsWith('/forms/')) {
    return NextResponse.next();
  }

  // Most site traffic does not need Edge Auth — skip entirely (was calling getUser on every page).
  if (!needsAuthGate(path)) {
    return NextResponse.next();
  }

  const isChatManifest = path === '/chat/manifest.webmanifest';
  // Local preview of OneDrive folder access. Production always requires a login.
  if (
    process.env.NODE_ENV === 'development' &&
    path.startsWith('/dashboard/documents') &&
    request.nextUrl.searchParams.get('onedrive') === 'preview'
  ) {
    return NextResponse.next();
  }
  const isProtected =
    path.startsWith('/dashboard') ||
    (path.startsWith('/chat') && !isChatManifest) ||
    path.startsWith('/admin');

  // No session cookie → redirect protected routes without any Supabase network call.
  if (!hasSupabaseAuthCookie(request)) {
    if (isProtected || path.startsWith('/account-pending')) {
      const login = new URL('/login', request.url);
      if (path.startsWith('/chat')) {
        login.searchParams.set('next', path + request.nextUrl.search);
      }
      return NextResponse.redirect(login);
    }
    return NextResponse.next();
  }

  const authCookies = request.cookies.getAll().map((c) => c.name).filter((n) => n.startsWith('sb-') && n.includes('auth-token'));
  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  try {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      console.warn('Supabase env vars missing - skipping middleware auth checks');
      return response;
    }

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return request.cookies.get(name)?.value;
          },
          set(name: string, value: string, options: CookieOptions) {
            request.cookies.set({ name, value, ...options });
            response = NextResponse.next({
              request: { headers: request.headers },
            });
            response.cookies.set({ name, value, ...options });
          },
          remove(name: string, options: CookieOptions) {
            request.cookies.set({ name, value: '', ...options });
            response = NextResponse.next({
              request: { headers: request.headers },
            });
            response.cookies.set({ name, value: '', ...options });
          },
        },
      },
    );

    async function loadProfileFor(userId: string): Promise<ProfileGate | null> {
      const result = await withBudget(
        Promise.resolve(
          supabase
            .from('profiles')
            .select('hiring_portal_only, approved, role')
            .eq('id', userId)
            .maybeSingle(),
        ),
      );
      return (result?.data as ProfileGate | null) ?? null;
    }

    // The dashboard verifies with getUser, so /login must too or a dead session bounces between them forever.
    if (path === '/login') {
      const verified = await withBudget(supabase.auth.getUser());
      const verifiedUser = verified?.data.user ?? null;
      if (!verifiedUser) {
        response.cookies.set({ name: GATE_COOKIE, value: '', path: '/', maxAge: 0 });
        return response;
      }
      const p = await loadProfileFor(verifiedUser.id);
      if (p?.hiring_portal_only) {
        return NextResponse.redirect(new URL('/hiring/portal', request.url));
      }
      const dest =
        p?.role === 'super_admin' || p?.approved === true ? '/dashboard' : '/account-pending';
      const redirect = NextResponse.redirect(new URL(dest, request.url));
      if (dest === '/dashboard' && p) rememberGate(redirect, verifiedUser.id);
      return redirect;
    }

    // Cookie-local session first (no Auth round-trip). Falls back to getUser only if needed.
    const sessionResult = await withBudget(supabase.auth.getSession());
    let user = sessionResult?.data.session?.user ?? null;

    let failure = sessionResult?.error;
    if (!user) {
      const userResult = await withBudget(supabase.auth.getUser());
      user = userResult?.data.user ?? null;
      failure = failure ?? userResult?.error;
    }

    // Auth answered that this sign-in has ended. Go to the login page now, instead of sending the whole portal first.
    // Too many requests (429), a timeout or a server error says nothing about the sign-in.
    const status = failure?.status ?? 0;
    if (!user && isProtected && status >= 400 && status < 500 && status !== 429) {
      const login = new URL('/login', request.url);
      if (path.startsWith('/chat')) login.searchParams.set('next', path + request.nextUrl.search);
      const redirect = NextResponse.redirect(login);
      for (const name of [...authCookies, GATE_COOKIE]) redirect.cookies.set({ name, value: '', path: '/', maxAge: 0 });
      return redirect;
    }

    // Auth hung or failed under load: fail open so dashboard does not 504.
    if (!user) {
      if (isProtected || path.startsWith('/account-pending')) {
        // Cookie existed but Auth timed out — let the page load; client will reconcile.
        return response;
      }
      return response;
    }

    const gateCached = request.cookies.get(GATE_COOKIE)?.value === user.id;

    const loadProfile = () => loadProfileFor(user!.id);

    // /account-pending
    if (path.startsWith('/account-pending')) {
      if (gateCached) {
        return NextResponse.redirect(new URL('/dashboard', request.url));
      }
      const p = await loadProfile();
      if (p?.hiring_portal_only) {
        return NextResponse.redirect(new URL('/hiring/portal', request.url));
      }
      if (p?.role === 'super_admin' || p?.approved === true) {
        return NextResponse.redirect(new URL('/dashboard', request.url));
      }
      return response;
    }

    // Hiring-only + approval gate. A recent pass skips the profile round-trip.
    if (isProtected) {
      if (gateCached) return response;
      // The home page loads the member anyway and makes the same check, so it is not asked for twice.
      if (path === '/dashboard') return response;
      const p = await loadProfile();
      if (p) {
        if (p.hiring_portal_only) {
          return NextResponse.redirect(new URL('/hiring/portal', request.url));
        }
        const canUseDashboard = p.role === 'super_admin' || p.approved === true;
        if (!canUseDashboard) {
          return NextResponse.redirect(new URL('/account-pending', request.url));
        }
        return rememberGate(response, user.id);
      }
    }

    return response;
  } catch (err) {
    console.error('Middleware error - allowing request to proceed', err);
    return response;
  }
}

// Pages that are only fetched ahead for the links on the screen hold no data (just the loading screen), so they are not
// checked. Both headers must be there: with only one of them the server could send the real page.
export const config = {
  matcher: [
    {
      source: '/((?!_next/static|_next/image|favicon.ico|forms(?:/|$)|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
      missing: [{ type: 'header', key: 'next-router-prefetch' }],
    },
    {
      source: '/((?!_next/static|_next/image|favicon.ico|forms(?:/|$)|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
      missing: [{ type: 'header', key: 'rsc' }],
    },
  ],
};
