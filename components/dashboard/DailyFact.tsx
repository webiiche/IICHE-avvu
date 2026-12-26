import { factFor } from '@/lib/cheme-facts';

/** One short fact a day; on some days, about something that happened on that date. */
export default function DailyFact({ day }: { day: number }) {
  const { dated, text } = factFor(day);
  return (
    <section aria-labelledby="daily-fact" className="premium-card rounded-2xl p-5 sm:p-6">
      <h3 id="daily-fact" className="text-lg font-bold text-gray-900">{dated ? 'Today in science' : 'Did you know?'}</h3>
      <p className="mt-2 text-base text-gray-800">{text}</p>
    </section>
  );
}
