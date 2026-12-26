'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { TOPICS, answerText, isRight, questionSet, readNumber, score, type GateQuestion, type Topic } from '@/lib/gate';

const TEST_QUESTIONS = 10;
const TEST_MINUTES = 20;
const STORAGE = 'portal-gate-practice';
type Tally = Partial<Record<Topic, [right: number, tried: number]>>;

function Answer({ question, value, onChange, onEnter, locked, show }: { question: GateQuestion; value: string; onChange: (value: string) => void; onEnter?: () => void; locked: boolean; show: boolean }) {
  if (question.kind === 'choice') {
    return (
      <div className="lp-options">
        {question.options.map((option, i) => (
          <button
            key={option}
            type="button"
            disabled={locked}
            aria-pressed={value === String(i)}
            onClick={() => onChange(String(i))}
            className={show && i === question.right ? 'is-right' : show && value === String(i) ? 'is-wrong' : value === String(i) ? 'is-picked' : ''}
          >
            {option}{show && i === question.right && ' ✓'}{show && value === String(i) && i !== question.right && ' ✗'}
          </button>
        ))}
      </div>
    );
  }
  return (
    <form className="lp-number" onSubmit={(e) => { e.preventDefault(); onEnter?.(); }}>
      <input inputMode="decimal" autoComplete="off" aria-label={`Your answer${question.unit ? ` in ${question.unit}` : ''}`} placeholder="Your answer" value={value} readOnly={locked} onChange={(e) => onChange(e.target.value)} />
      {question.unit && <span>{question.unit}</span>}
    </form>
  );
}

const given = (question: GateQuestion, value: string): number | null => (value.trim() === '' ? null : question.kind === 'choice' ? Number(value) : readNumber(value));

function Practice() {
  const [topic, setTopic] = useState<Topic | null>(null);
  const [queue, setQueue] = useState<GateQuestion[]>(() => questionSet(8, null));
  const [value, setValue] = useState('');
  const [checked, setChecked] = useState(false);
  const [tally, setTally] = useState<Tally>({});
  const question = queue[0];

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE) || 'null');
      if (saved && typeof saved === 'object') setTally(saved);
    } catch {}
  }, []);

  const change = (next: Topic | null) => {
    setTopic(next);
    setQueue(questionSet(8, next));
    setValue('');
    setChecked(false);
  };
  const next = () => {
    setQueue(queue.length > 1 ? queue.slice(1) : questionSet(8, topic));
    setValue('');
    setChecked(false);
  };
  const check = (text: string) => {
    const answer = given(question, text);
    if (checked || answer === null || Number.isNaN(answer)) return;
    setValue(text);
    setChecked(true);
    const [right, tried] = tally[question.topic] ?? [0, 0];
    const now = { ...tally, [question.topic]: [right + (isRight(question, answer) ? 1 : 0), tried + 1] as [number, number] };
    setTally(now);
    try {
      localStorage.setItem(STORAGE, JSON.stringify(now));
    } catch {}
  };
  const correct = checked && isRight(question, given(question, value) ?? NaN);
  const count = (id: Topic) => (tally[id] ? ` ${tally[id]![0]}/${tally[id]![1]}` : '');

  return (
    <div className="lp-gate">
      <div className="lp-topics" role="group" aria-label="Topic">
        <button type="button" aria-pressed={topic === null} onClick={() => change(null)}>All topics</button>
        {(Object.keys(TOPICS) as Topic[]).map((id) => <button key={id} type="button" aria-pressed={topic === id} onClick={() => change(id)}>{TOPICS[id]}<span>{count(id)}</span></button>)}
      </div>
      <div>
        <p className="lp-topic">{TOPICS[question.topic]}{question.kind === 'number' && ', numerical answer'}</p>
        <p className="lp-question">{question.q}</p>
        <Answer question={question} value={value} locked={checked} show={checked} onChange={(text) => (question.kind === 'choice' ? check(text) : setValue(text))} onEnter={() => (checked ? next() : check(value))} />
        <div role="status" className="lp-why">
          {checked && <p><strong>{correct ? 'Correct!' : `The answer is ${answerText(question)}.`}</strong> {question.why}</p>}
        </div>
        <div className="lp-actions">
          {question.kind === 'number' && !checked && <button type="button" className="lp-button" disabled={Number.isNaN(readNumber(value))} onClick={() => check(value)}>Check answer</button>}
          <button type="button" className={`lp-button ${checked ? '' : 'is-quiet'}`} onClick={next}>{checked ? 'Next question' : 'Skip'}</button>
        </div>
      </div>
    </div>
  );
}

function Test() {
  const [paper, setPaper] = useState<GateQuestion[] | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [now, setNow] = useState(0);
  const [end, setEnd] = useState(0);
  const [left, setLeft] = useState(0);
  const [done, setDone] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const finish = useCallback(() => {
    setDone(true);
    top.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  useEffect(() => {
    if (!end || done) return;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(seconds);
      if (!seconds) finish();
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [done, end, finish]);

  const start = () => {
    setPaper(questionSet(TEST_QUESTIONS, null));
    setAnswers(Array(TEST_QUESTIONS).fill(''));
    setNow(0);
    setDone(false);
    setLeft(TEST_MINUTES * 60);
    setEnd(Date.now() + TEST_MINUTES * 60_000);
  };

  if (!paper) {
    return (
      <div className="lp-result">
        <h4>{TEST_QUESTIONS} questions in {TEST_MINUTES} minutes</h4>
        <p>One mark each, from all topics. A wrong choice loses ⅓ mark; a wrong numerical answer loses nothing.</p>
        <button type="button" className="lp-button" onClick={start}>Start the test</button>
      </div>
    );
  }
  const marked = paper.map((question, i) => {
    const answer = given(question, answers[i]);
    return { question, given: answer !== null && Number.isNaN(answer) ? null : answer };
  });
  if (done) {
    const { marks, right, wrong, skipped } = score(marked);
    return (
      <div ref={top}>
        <div className="lp-result" role="status">
          <h4>{marks} out of {paper.length}</h4>
          <p>{right} right, {wrong} wrong, {skipped} not answered</p>
          <button type="button" className="lp-button" onClick={start}>Take a new test</button>
        </div>
        <ol className="lp-review">
          {marked.map(({ question, given: answer }, i) => (
            <li key={question.q}>
              <p><strong>{question.q}</strong></p>
              <p>{answer === null ? 'Not answered.' : isRight(question, answer) ? 'Right.' : `You answered ${question.kind === 'choice' ? question.options[answer] : answers[i]}.`} The answer is <strong>{answerText(question)}</strong>.</p>
              <p>{question.why}</p>
            </li>
          ))}
        </ol>
      </div>
    );
  }
  const set = (text: string) => setAnswers(answers.map((old, i) => (i === now ? (paper[now].kind === 'choice' && old === text ? '' : text) : old)));
  return (
    <div ref={top}>
      <div className="lp-rush-top"><span>Question {now + 1} of {paper.length}</span><span>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} left</span></div>
      <div className="lp-numbers" role="group" aria-label="Questions">
        {paper.map((_, i) => <button key={i} type="button" aria-current={i === now} aria-label={`Question ${i + 1}${answers[i].trim() ? ', answered' : ''}`} className={answers[i].trim() ? 'is-done' : ''} onClick={() => setNow(i)}>{i + 1}</button>)}
      </div>
      <p className="lp-question">{paper[now].q}</p>
      <Answer question={paper[now]} value={answers[now]} locked={false} show={false} onChange={set} onEnter={() => setNow(Math.min(now + 1, paper.length - 1))} />
      <div className="lp-actions">
        {now < paper.length - 1 && <button type="button" className="lp-button" onClick={() => setNow(now + 1)}>Next</button>}
        <button type="button" className={`lp-button ${now < paper.length - 1 ? 'is-quiet' : ''}`} onClick={finish}>Finish and see marks</button>
      </div>
    </div>
  );
}

export default function GatePractice() {
  const [test, setTest] = useState(false);
  return (
    <div className="lp-games">
      <div className="lp-tabs" role="group" aria-label="GATE practice">
        <button type="button" aria-pressed={!test} onClick={() => setTest(false)}>Practice</button>
        <button type="button" aria-pressed={test} onClick={() => setTest(true)}>Timed test</button>
      </div>
      <div className="lp-panel">{test ? <Test /> : <Practice />}</div>
    </div>
  );
}
