'use client';

import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import AnimatedEventProgress from '@/components/dashboard/AnimatedEventProgress';
import AnimatedSection from '@/components/dashboard/AnimatedSection';

type LoadState = 'loading' | 'ready' | 'empty' | 'error';

export default function DashboardEventProgressLoader() {
  const [state, setState] = useState<LoadState>('loading');
  const [events, setEvents] = useState<any[]>([]);

  const load = () => {
    setState('loading');
    const request = () =>
      fetch('/api/dashboard/event-progress', { credentials: 'same-origin' }).then((res) => {
        if (!res.ok) throw new Error('busy');
        return res;
      });
    request()
      .catch(async () => {
        await new Promise((resolve) => setTimeout(resolve, 2000 + Math.random() * 3000));
        return request();
      })
      .then(async (res) => {
        const body = await res.json();
        const list = Array.isArray(body?.events) ? body.events : [];
        setEvents(list);
        setState(list.length > 0 ? 'ready' : 'empty');
      })
      .catch(() => {
        setEvents([]);
        setState('error');
      });
  };

  useEffect(() => {
    load();
  }, []);

  if (state === 'empty') return null;

  if (state === 'error') {
    return (
      <AnimatedSection delay={0.12}>
        <div className="mb-6 sm:mb-8">
          <h3 className="text-xl sm:text-2xl font-bold dashboard-section-title mb-3 sm:mb-4">Event Progress</h3>
          <div className="premium-card rounded-2xl shadow-lg p-4 sm:p-6 flex items-center justify-between gap-3">
            <p className="text-sm text-gray-600">Couldn’t load event progress right now.</p>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              <RefreshCw className="w-4 h-4" />
              Retry
            </button>
          </div>
        </div>
      </AnimatedSection>
    );
  }

  if (state === 'loading') {
    return (
      <AnimatedSection delay={0.12}>
        <div className="mb-6 sm:mb-8">
          <h3 className="text-xl sm:text-2xl font-bold dashboard-section-title mb-3 sm:mb-4">Event Progress</h3>
          <div className="premium-card rounded-2xl shadow-lg p-4 sm:p-6 space-y-3">
            <div className="h-16 animate-pulse rounded-xl bg-white/50" />
            <div className="h-16 animate-pulse rounded-xl bg-white/40" />
          </div>
        </div>
      </AnimatedSection>
    );
  }

  return (
    <AnimatedSection delay={0.12}>
      <div className="mb-6 sm:mb-8">
        <h3 className="text-xl sm:text-2xl font-bold dashboard-section-title mb-3 sm:mb-4">Event Progress</h3>
        <div className="premium-card rounded-2xl shadow-lg p-4 sm:p-6">
          <AnimatedEventProgress events={events} />
        </div>
      </div>
    </AnimatedSection>
  );
}
