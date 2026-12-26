import PortalName from '@/components/PortalName';
import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import { Calendar, MapPin } from 'lucide-react';
import AddToCalendar from '@/components/events/AddToCalendar';
import ShareEvent from '@/components/events/ShareEvent';
import { eventDayKeys, formatEventDays, formatPortalDate } from '@/lib/portal-date';

export default async function EventsPage() {
  const supabase = await createClient();

  const { data: events } = await supabase
    .from('events')
    .select(`
      *,
      committee:committees(name)
    `)
    .eq('status', 'active')
    .order('date', { ascending: false });

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <Link href="/" className="text-2xl font-bold text-blue-600"><PortalName /></Link>
            <div className="flex gap-4">
              <Link href="/committees" className="text-gray-700 hover:text-blue-600">Wings</Link>
              <Link href="/events" className="text-blue-600 font-medium">Events</Link>
              <Link href="/kickoff" className="text-gray-700 hover:text-blue-600">Kickoff</Link>
              <Link href="/smashoff" className="text-gray-700 hover:text-blue-600">Smash Off</Link>
              <Link href="/login" className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">Login</Link>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Upcoming Events</h1>
          <p className="text-xl text-gray-600">
            Stay updated with our latest programs and activities
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {(events as any)?.map((event: any) => (
            <div key={event.id} id={`event-${event.id}`} className="scroll-mt-6 target:ring-2 target:ring-blue-500 bg-white rounded-xl shadow-md hover:shadow-xl transition p-6">
              <div className="mb-4">
                <span className="inline-block bg-blue-100 text-blue-800 text-xs font-semibold px-3 py-1 rounded-full">
                  {event.committee?.name || 'General'}
                </span>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">{event.title}</h3>
              {event.description && (
                <p className="text-gray-600 mb-4 line-clamp-3">{event.description}</p>
              )}
              <div className="space-y-2 text-sm text-gray-500">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  <span>{eventDayKeys(event.date, event.end_date).length > 1 ? formatEventDays(event.date, event.end_date) : formatPortalDate(event.date)}</span>
                </div>
                {event.location && (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    <span>{event.location}</span>
                  </div>
                )}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <ShareEvent id={event.id} title={event.title} when={formatEventDays(event.event_date || event.date, event.end_date)} location={event.location} />
                <AddToCalendar
                  path={`/events#event-${event.id}`}
                  entry={{ id: event.id, title: event.title, start: event.event_date || event.date || '', end: event.end_date, duration: event.event_duration, location: event.location, details: event.description }}
                />
              </div>
            </div>
          ))}
        </div>

        {(!events || events.length === 0) && (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No events scheduled at the moment</p>
          </div>
        )}
      </main>
    </div>
  );
}
