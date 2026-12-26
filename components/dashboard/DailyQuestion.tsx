'use client';

import { useDailyQuestion } from '@/hooks/useDailyQuestion';
import { questionFor } from '@/lib/cheme-quiz';

/** One chemical engineering question a day. */
export default function DailyQuestion() {
  const { day, chosen, streak, best, choose } = useDailyQuestion();

  if (day === null) return <div className="premium-card h-64 rounded-2xl" aria-hidden />;

  const { question, order } = questionFor(day);

  return (
    <section aria-labelledby="daily-question" className="premium-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id="daily-question" className="text-lg font-bold text-gray-900">Question of the day</h3>
        {streak > 0 && (
          <p className="text-sm text-gray-600">
            {streak} {streak === 1 ? 'day' : 'days'} in a row{best > streak ? `, best ${best}` : ''}
          </p>
        )}
      </div>
      <p className="mt-3 text-base text-gray-800">{question.q}</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {order.map((i) => {
          const right = chosen !== null && i === 0;
          const wrong = chosen === i && i !== 0;
          return (
            <button
              key={i}
              type="button"
              disabled={chosen !== null}
              onClick={() => choose(i)}
              className={`rounded-xl border px-4 py-3 text-left text-sm font-medium text-gray-800 ${
                right ? 'border-emerald-500 bg-emerald-500/20' : wrong ? 'border-rose-500 bg-rose-500/20' : 'border-gray-400/40 enabled:hover:border-indigo-400'
              }`}
            >
              {question.options[i]}
              {right && <span className="ml-2 font-bold">✓ Right answer</span>}
              {wrong && <span className="ml-2 font-bold">✗ Your answer</span>}
            </button>
          );
        })}
      </div>
      <div role="status">
        {chosen !== null && (
          <p className="mt-4 text-sm text-gray-700">
            <strong>{chosen === 0 ? 'Correct!' : 'Not this time.'}</strong> {question.why} A new question comes tomorrow.
          </p>
        )}
      </div>
    </section>
  );
}
