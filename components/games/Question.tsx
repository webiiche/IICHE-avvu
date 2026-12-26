'use client';

import { useDailyQuestion } from '@/hooks/useDailyQuestion';
import { questionFor } from '@/lib/cheme-quiz';

export default function Question() {
  const { day, chosen, streak, choose } = useDailyQuestion(true);
  if (day === null) return <p role="status">Loading today&apos;s question…</p>;
  const { question, order } = questionFor(day);
  return (
    <div className="lp-word">
      <div>
        <p>One question every day, the same for everyone.</p>
        {streak > 0 && <p>{streak} {streak === 1 ? 'day' : 'days'} in a row</p>}
      </div>
      <div>
        <p className="lp-question">{question.q}</p>
        <div className="lp-options">
          {order.map((i) => (
            <button key={i} type="button" disabled={chosen !== null} onClick={() => choose(i)} className={chosen === null ? '' : i === 0 ? 'is-right' : i === chosen ? 'is-wrong' : ''}>
              {question.options[i]}{chosen !== null && i === 0 && ' ✓'}{chosen === i && i !== 0 && ' ✗'}
            </button>
          ))}
        </div>
        <p role="status" className="lp-note">{chosen !== null && <><strong>{chosen === 0 ? 'Correct!' : 'Not this time.'}</strong> {question.why}</>}</p>
      </div>
    </div>
  );
}
