'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { loadPortalShell } from '@/lib/portal-shell';
import { PortalPresenceContext, type PortalPresenceValue } from '@/components/dashboard/PortalPresenceContext';
import MustChangePasswordGate from '@/components/auth/MustChangePasswordGate';
import { isDemoEmail, isDemoModeClient } from '@/lib/demo';

/** When many members arrive together, redraw the online list once a second instead of once per person. */
const PRESENCE_REDRAW_MS = 1000;

const CHAT_SETUP_KEY = 'portal-chat-setup';

/** Adds the member to the default chat groups. It is slow and rarely changes anything, so once a day is enough. */
function joinDefaultChatsDaily(supabase: ReturnType<typeof createClient>, userId: string) {
  const stamp = `${userId}:${new Date().toDateString()}`;
  try {
    if (localStorage.getItem(CHAT_SETUP_KEY) === stamp) return;
  } catch {
    return;
  }
  // A random delay keeps members who sign in together from running this at the same moment.
  setTimeout(() => {
    void supabase.rpc('ensure_default_chat_memberships').then(({ error }) => {
      if (error) return;
      try { localStorage.setItem(CHAT_SETUP_KEY, stamp); } catch { /* ignore */ }
    });
  }, 5000 + Math.random() * 25000);
}

/**
 * Subscribes authenticated dashboard visitors to shared presence (deferred so first paint stays fast).
 */
export default function PortalPresenceProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [viewerIsAdmin, setViewerIsAdmin] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    let cancelled = false;
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let redrawId: ReturnType<typeof setTimeout> | undefined;

    const redraw = () => {
      redrawId = undefined;
      const ids = Object.keys(channelRef.current?.presenceState() ?? {});
      setOnlineUserIds((prev) => (prev.size === ids.length && ids.every((id) => prev.has(id)) ? prev : new Set(ids)));
    };

    const connect = () => {
      void (async () => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || cancelled) {
          if (!cancelled) setReady(true);
          return;
        }

        if (isDemoEmail(user.email) || isDemoModeClient()) {
          if (!cancelled) {
            setOnlineUserIds(new Set());
            setViewerIsAdmin(false);
            setCurrentUserId(null);
            setReady(true);
          }
          return;
        }

        setCurrentUserId(user.id);

        const p = (await loadPortalShell())?.profile as { is_admin?: boolean; is_faculty?: boolean; role?: string } | null;
        const isAdmin =
          !!p?.is_admin ||
          !!p?.is_faculty ||
          ['super_admin', 'secretary'].includes(String(p?.role || ''));
        if (cancelled) return;
        setViewerIsAdmin(isAdmin);
        joinDefaultChatsDaily(supabase, user.id);

        const ch = supabase.channel('online-users', { config: { presence: { key: user.id } } });
        channelRef.current = ch;

        ch.on('presence', { event: 'sync' }, () => {
          if (!cancelled && redrawId === undefined) redrawId = setTimeout(redraw, PRESENCE_REDRAW_MS);
        }).subscribe(async (status: string) => {
          if (status === 'SUBSCRIBED' && channelRef.current) {
            await channelRef.current.track({ user_id: user.id, online_at: new Date().toISOString() });
          }
        });
        if (!cancelled) setReady(true);
      })();
    };

    const schedule = () => {
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(() => connect(), { timeout: 2500 });
      } else {
        timeoutId = setTimeout(connect, 1200);
      }
    };

    schedule();

    return () => {
      cancelled = true;
      if (idleId != null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId) clearTimeout(timeoutId);
      if (redrawId) clearTimeout(redrawId);
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [supabase]);

  const value = useMemo<PortalPresenceValue>(
    () => ({
      onlineUserIds,
      viewerIsAdmin,
      showOnlinePresence: !!currentUserId,
      currentUserId,
      ready,
    }),
    [onlineUserIds, viewerIsAdmin, currentUserId, ready],
  );

  return (
    <PortalPresenceContext.Provider value={value}>
      <MustChangePasswordGate />
      {children}
    </PortalPresenceContext.Provider>
  );
}
