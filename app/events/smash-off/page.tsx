import type { Metadata } from 'next';
import SmashoffResults from '@/components/results/SmashoffResults';

// Made once every ten minutes and shared by all visitors.
export const revalidate = 600;

export const metadata: Metadata = { title: 'Smash Off results | AIChE and IIChE AVVU SC', description: 'Winners, points table and every match of the Smash Off badminton tournament at Amrita Vishwa Vidyapeetham, Coimbatore.' };

export default function Page() {
  return <SmashoffResults />;
}
