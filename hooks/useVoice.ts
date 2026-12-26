'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { listenProblem, spokenParts } from '@/lib/voice';

type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

/** idle, listening, sending (the heard words are shown for a moment first), or speaking the reply. */
export type VoiceState = 'idle' | 'listening' | 'sending' | 'speaking';

const LANGUAGE = 'en-IN';
const SEND_AFTER_MS = 2000;

function recognitionClass(): (new () => Recognition) | null {
  const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Listening and speaking with what the browser has built in: no service of our own, nothing stored. */
export function useVoice({ onWords, onSend }: { onWords: (words: string) => void; onSend: (words: string) => void }) {
  const [supported, setSupported] = useState(false);
  const [state, setState] = useState<VoiceState>('idle');
  const [problem, setProblem] = useState('');
  const recognition = useRef<Recognition | null>(null);
  const timer = useRef(0);
  const speech = useRef(0);
  const handlers = useRef({ onWords, onSend });
  handlers.current = { onWords, onSend };

  useEffect(() => setSupported(recognitionClass() !== null), []);

  /** Stops listening, sending and speaking. */
  const stop = useCallback(() => {
    window.clearTimeout(timer.current);
    const running = recognition.current;
    recognition.current = null;
    running?.abort();
    speech.current += 1;
    window.speechSynthesis?.cancel();
    setState('idle');
  }, []);

  useEffect(() => stop, [stop]);

  const listen = useCallback((before: string) => {
    const Recognizer = recognitionClass();
    if (!Recognizer) return;
    stop();
    setProblem('');
    // iPhones only speak later if speech was first used during a tap.
    if (window.speechSynthesis) window.speechSynthesis.speak(new SpeechSynthesisUtterance(''));

    const current = new Recognizer();
    const start = before.trim() ? `${before.trim()} ` : '';
    let words = '';
    let failed = false;
    current.lang = LANGUAGE;
    current.interimResults = true;
    current.onresult = (event) => {
      if (recognition.current !== current) return;
      words = Array.from(event.results, (result) => result[0].transcript).join('').trim();
      handlers.current.onWords(start + words);
    };
    current.onerror = (event) => {
      if (recognition.current !== current) return;
      failed = true;
      setProblem(listenProblem(event.error));
    };
    current.onend = () => {
      if (recognition.current !== current) return;
      recognition.current = null;
      if (failed || !words) {
        setState('idle');
        if (!failed) setProblem(listenProblem('no-speech'));
        return;
      }
      setState('sending');
      timer.current = window.setTimeout(() => {
        setState('idle');
        handlers.current.onSend(start + words);
      }, SEND_AFTER_MS);
    };
    recognition.current = current;
    try {
      current.start();
      setState('listening');
    } catch {
      recognition.current = null;
      setProblem(listenProblem('unknown'));
    }
  }, [stop]);

  /** The member is done talking before the browser noticed. */
  const finish = useCallback(() => recognition.current?.stop(), []);

  const speak = useCallback((reply: string) => {
    const synth = window.speechSynthesis;
    const parts = spokenParts(reply);
    if (!synth || !parts.length) return;
    synth.cancel();
    const turn = ++speech.current;
    const voices = synth.getVoices();
    const voice = voices.find((v) => v.lang.replace('_', '-') === LANGUAGE) ?? voices.find((v) => v.lang.startsWith('en'));
    const done = () => {
      if (speech.current === turn) setState('idle');
    };
    parts.forEach((part, i) => {
      const line = new SpeechSynthesisUtterance(part);
      line.lang = voice?.lang ?? LANGUAGE;
      if (voice) line.voice = voice;
      if (i === parts.length - 1) line.onend = done;
      line.onerror = done;
      synth.speak(line);
    });
    setState('speaking');
  }, []);

  return { supported, state, problem, listen, finish, stop, speak };
}
