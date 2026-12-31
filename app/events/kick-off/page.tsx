import type { Metadata } from 'next';
import KickoffResults from '@/components/results/KickoffResults';

// Made once every ten minutes and shared by all visitors.
export const revalidate = 600;

export const metadata: Metadata = { title: 'Kick Off results | AIChE and IIChE AVVU SC', description: 'Winners, points table and every match of the Kick Off football tournament at Amrita Vishwa Vidyapeetham, Coimbatore.' };

export default function Page() {
  return <KickoffResults />;
}
