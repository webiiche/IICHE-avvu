'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import PageHeader from '@/components/PageHeader';
import DashboardAtmosphere from '@/components/react-bits/DashboardAtmosphere';
import PortalLoadingScreen from '@/components/PortalLoadingScreen';
import { Image as ImageIcon, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';
import { isPortalAdmin } from '@/lib/permissions';
import PosterEditor from '@/components/events/PosterEditor';
import { LOGISTICS_TASK_EVENT_STATUSES } from '@/lib/event-logistics';
import { isMultimediaMembership } from '@/lib/wing-duties';

export default function PostersPage() {
  const [events, setEvents] = useState<any[]>([]);
  const [selectedEvent, setSelectedEvent] = useState('');
  const [pageLoading, setPageLoading] = useState(true);
  const [isGraphics, setIsGraphics] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setPageLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/login');
      return;
    }

    const [{ data: memberships }, { data: profile }] = await Promise.all([
      supabase.from('committee_members').select('committee_id, committees(name)').eq('user_id', user.id),
      supabase.from('profiles').select('is_admin, role').eq('id', user.id).maybeSingle(),
    ]);

    const graphics = isMultimediaMembership(memberships as any);
    const admin = isPortalAdmin(profile);
    setIsGraphics(graphics);
    setIsAdmin(admin);

    if (!graphics && !admin) {
      toast.error('Only Multimedia can upload posters');
      router.push('/dashboard');
      setPageLoading(false);
      return;
    }

    const { data: evs } = await supabase
      .from('events')
      .select('id, title, poster_url, poster_status, committees(name)')
      .in('status', [...LOGISTICS_TASK_EVENT_STATUSES])
      .order('created_at', { ascending: false });

    setEvents(evs || []);
    setPageLoading(false);
  }

  const chosen = events.find((ev) => ev.id === selectedEvent);

  if (pageLoading) {
    return <PortalLoadingScreen message="Loading posters…" variant="events" />;
  }

  if (!isGraphics && !isAdmin) return null;

  function statusLabel(s: string | null | undefined) {
    if (!s) return null;
    const m: Record<string, string> = {
      pending_president_approval: 'Waiting for the president or vice president',
      pending_faculty_approval: 'Pending faculty',
      approved: 'Published',
      rejected: 'Rejected',
      needs_alteration: 'Changes requested',
    };
    return m[s] || s;
  }

  return (
    <div className="min-h-screen bg-mesh relative overflow-hidden">
      <DashboardAtmosphere />
      <PageHeader title="Upload event posters" gradientTitle />

      <div className="max-w-3xl mx-auto px-4 py-8 relative z-10">
        <p className="text-sm text-gray-600 mb-6">
          Choose an event to see its posters and add more. The president or vice president approves them, then faculty.
        </p>

        <div className="premium-panel rounded-2xl p-8 shadow-lg">
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Event *</label>
              <select
                value={selectedEvent}
                onChange={(e) => setSelectedEvent(e.target.value)}
                required
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl bg-white focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Choose event</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                    {ev.committees?.name ? ` — ${ev.committees.name}` : ''}
                    {ev.poster_status ? ` [${statusLabel(ev.poster_status)}]` : ''}
                  </option>
                ))}
              </select>
              {selectedEvent && (
                <Link
                  href={`/dashboard/event-detail/${selectedEvent}`}
                  className="inline-flex items-center gap-1 text-xs text-indigo-600 mt-2 hover:underline"
                >
                  Open event detail <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>

            {chosen && (
              <PosterEditor
                key={`${chosen.id}:${chosen.poster_url}`}
                event={chosen}
                onSaved={() => {
                  setSelectedEvent('');
                  void loadData();
                }}
              />
            )}
          </div>
        </div>

        {events.length === 0 && (
          <div className="mt-6 premium-panel rounded-2xl p-8 text-center">
            <ImageIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-600">No active or in-progress events to attach a poster to.</p>
          </div>
        )}
      </div>
    </div>
  );
}
