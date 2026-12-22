'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { LIVE_HEARTBEAT_WINDOW_MS } from '@/lib/meeting-report';

/** Number of members in each portal meeting room right now, refreshed every 30 seconds. */
export function useLiveMeetings(meetingId?: string): Map<string, number> {
  const [counts, setCounts] = useState<Map<string, number>>(new Map());

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    async function refresh() {
      if (document.hidden) return;
      let query = supabase
        .from('meeting_participants')
        .select('meeting_id')
        .gte('live_last_seen_at', new Date(Date.now() - LIVE_HEARTBEAT_WINDOW_MS).toISOString());
      if (meetingId) query = query.eq('meeting_id', meetingId);
      const { data } = await query;
      if (cancelled) return;
      const next = new Map<string, number>();
      for (const row of (data || []) as { meeting_id: string }[]) {
        next.set(row.meeting_id, (next.get(row.meeting_id) || 0) + 1);
      }
      // Always a new Map, so scheduled-time meetings are re-checked on each tick too.
      setCounts(next);
    }

    void refresh();
    const timer = setInterval(() => void refresh(), 30_000);
    const onVisible = () => void refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [meetingId]);

  return counts;
}
