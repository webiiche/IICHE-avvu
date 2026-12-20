import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { createDemoAwareFetch } from '@/lib/supabase/demo-fetch';

let browserClient: SupabaseClient | null = null;
let sessionUser: User | null | undefined;

const REQUEST_TIMEOUT_MS = 20_000;

/**
 * Bound every REST/auth request in time and retry transient failures once.
 * Storage transfers are left alone (uploads can legitimately be slow).
 */
function withRequestResilience(base: typeof fetch): typeof fetch {
  return async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method || 'GET').toUpperCase();
    const isApiCall = url.includes('/rest/v1/') || url.includes('/auth/v1/');
    if (!isApiCall) return base(input, init);

    const canRetry = method === 'GET' || method === 'HEAD';
    const attempts = canRetry ? 2 : 1;
    let lastError: unknown = null;

    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const controller = new AbortController();
      const outerSignal = init?.signal;
      const onOuterAbort = () => controller.abort();
      if (outerSignal) {
        if (outerSignal.aborted) throw new DOMException('Aborted', 'AbortError');
        outerSignal.addEventListener('abort', onOuterAbort, { once: true });
      }
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        const res = await base(input, { ...init, signal: controller.signal });
        clearTimeout(timer);
        if (canRetry && attempt < attempts - 1 && [502, 503, 504].includes(res.status)) {
          lastError = new Error(`Server responded ${res.status}`);
          continue;
        }
        return res;
      } catch (err) {
        clearTimeout(timer);
        lastError = err;
        if (outerSignal?.aborted) throw err;
        const timedOut = controller.signal.aborted;
        if (timedOut) lastError = new Error('The request timed out. Check your connection and try again.');
        if (!canRetry || attempt >= attempts - 1) break;
      } finally {
        outerSignal?.removeEventListener('abort', onOuterAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error('Network request failed');
  };
}

export function createClient() {
  if (browserClient) return browserClient;
  browserClient = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        fetch: withRequestResilience(createDemoAwareFetch(fetch)),
      },
    },
  );

  const auth = browserClient.auth;
  const originalGetUser = auth.getUser.bind(auth);
  auth.getUser = (async (...args: Parameters<typeof originalGetUser>) => {
    if (args.length === 0 && sessionUser) {
      return { data: { user: sessionUser }, error: null };
    }
    if (args.length === 0) {
      const { data: { session } } = await auth.getSession();
      if (session?.user) {
        sessionUser = session.user;
        return { data: { user: session.user }, error: null };
      }
    }
    const result = await originalGetUser(...args);
    if (result?.data?.user) sessionUser = result.data.user;
    return result;
  }) as typeof originalGetUser;

  auth.onAuthStateChange((_event, session) => {
    sessionUser = session?.user ?? null;
  });

  return browserClient;
}
