import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import NewsTab from '@/components/landing/NewsTab';
import { NEWS_TOPICS } from '@/lib/news';

type Props = { params: { topic: string } };

export const revalidate = 1800;
export const dynamicParams = false;
export const generateStaticParams = () => NEWS_TOPICS.filter(({ id }) => id !== 'industry').map(({ id }) => ({ topic: id }));

const find = (id: string) => NEWS_TOPICS.find((topic) => topic.id === id);

export function generateMetadata({ params }: Props): Metadata {
  const topic = find(params.topic);
  return topic ? { title: `${topic.title} | News | AIChE and IIChE AVVU SC`, description: topic.intro } : {};
}

export default function Page({ params }: Props) {
  const topic = find(params.topic);
  if (!topic) notFound();
  return <NewsTab topic={topic.id} />;
}
