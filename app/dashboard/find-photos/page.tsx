import type { Metadata } from 'next';
import PageHeader from '@/components/PageHeader';
import GuestLinksButton from '@/components/photo-finder/GuestLinksButton';
import PhotoFinder from '@/components/photo-finder/PhotoFinder';

export const metadata: Metadata = { title: 'Find my photos' };

export default function FindPhotosPage() {
  return (
    <div className="min-h-screen bg-mesh">
      <PageHeader title="Find my photos" gradientTitle />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-6">
        <PhotoFinder />
        <GuestLinksButton />
      </main>
    </div>
  );
}
