import { NextResponse } from 'next/server';
import { isDemoEmail } from '@/lib/demo';

/**
 * Server-side demo guard for API routes.
 *
 * The demo account is public by design (anyone can start a demo visit), so its
 * read-only limit must not rely on the browser-side demo fetch wrapper alone.
 * Write routes call this after authenticating the user and reject the demo
 * account with 403. Middleware applies the same block centrally for /api
 * writes; these route-level checks are defence in depth (and unit-testable).
 * Keep this helper server-only: it imports next/server.
 */
export function rejectDemoUser(user: { email?: string | null } | null | undefined): NextResponse | null {
  if (user && isDemoEmail(user.email)) {
    return NextResponse.json(
      { error: 'Forbidden: the demo account is read-only' },
      { status: 403 },
    );
  }
  return null;
}
