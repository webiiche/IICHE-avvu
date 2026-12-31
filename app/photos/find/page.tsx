import type { Metadata } from 'next';
import TabPage from '@/components/landing/TabPage';
import GuestFinder from '@/components/photo-finder/GuestFinder';

export const metadata: Metadata = { title: 'Find my photos | AIChE and IIChE AVVU SC', description: 'Find the photos you are in from our events, with a selfie and your event code.' };

export default function Page({ searchParams }: { searchParams: { code?: string | string[] } }) {
  const code = typeof searchParams.code === 'string' ? searchParams.code.slice(0, 20) : '';
  return <TabPage tab="photos" title="Find my photos" low><GuestFinder code={code} /></TabPage>;
}
