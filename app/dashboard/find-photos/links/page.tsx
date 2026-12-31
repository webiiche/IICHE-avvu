import type { Metadata } from 'next';
import PageHeader from '@/components/PageHeader';
import GuestLinks from '@/components/photo-finder/GuestLinks';

export const metadata: Metadata = { title: 'Guest photo links' };

export default function GuestLinksPage() {
  return (
    <div className="min-h-screen bg-mesh">
      <PageHeader title="Guest photo links" gradientTitle />
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-6"><GuestLinks /></main>
    </div>
  );
}
