import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { DEMO_FLAG_COOKIE } from '@/lib/demo';
import { createDemoAwareFetch } from '@/lib/supabase/demo-fetch';

/** A database that does not answer must not keep a page waiting: Vercel would only stop it after five minutes. */
const REQUEST_TIMEOUT_MS = 12_000;

const fetchInTime: typeof fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  // Files can take longer.
  if (init?.signal || url.includes('/storage/v1/')) return fetch(input, init);
  return fetch(input, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
};

export async function createClient() {
  const cookieStore = await cookies();
  const demoFetch = createDemoAwareFetch(fetchInTime, {
    cookieIsDemo: () => cookieStore.get(DEMO_FLAG_COOKIE)?.value === '1',
  });

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        fetch: demoFetch,
      },
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value, ...options });
          } catch {
            // Handle cookie setting errors (Server Component)
          }
        },
        remove(name: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value: '', ...options });
          } catch {
            // Handle cookie removal errors
          }
        },
      },
    },
  );
}
