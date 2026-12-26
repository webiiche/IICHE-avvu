import type { Metadata } from 'next';
import NewsTab from '@/components/landing/NewsTab';

// Made once every half hour and shared by all visitors.
export const revalidate = 1800;

export const metadata: Metadata = { title: 'News | AIChE and IIChE AVVU SC', description: 'Chemical engineering news: industry, innovations, plant incidents, internships and papers from our department.' };

export default function Page() {
  return <NewsTab topic="industry" />;
}
