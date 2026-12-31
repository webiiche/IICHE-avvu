import type { Metadata } from 'next';
import Photos from '@/components/landing/Photos';
import TabPage from '@/components/landing/TabPage';
import { loadLanding } from '@/lib/landing';
import { formatEventDays } from '@/lib/portal-date';

// Made once every five minutes and shared by all visitors, so the database is not asked for each of them.
export const revalidate = 300;

export const metadata: Metadata = { title: 'Photos | AIChE and IIChE AVVU SC', description: 'Photos and posters from the events of our student chapter.' };

export default async function PhotosPage() {
  const data = await loadLanding();
  const pictures = [
    ...data.slides,
    ...[...data.upcoming, ...data.past]
      .flatMap((event) => event.posters.map((src, i) => ({ event, src, id: i ? `${event.id}-${i + 1}` : event.id })))
      .map(({ event, src, id }) => ({ id, src, title: event.title, text: formatEventDays(event.start, event.end), href: null })),
  ];
  return (
    <TabPage tab="photos" title="In pictures">
      <p className="lp-intro">Were you at one of our events? <a href="/photos/find" className="lp-button">Find my photos</a></p>
      {pictures.length > 0 ? <Photos pictures={pictures} /> : <p className="lp-intro">Photos will be added soon.</p>}
    </TabPage>
  );
}
