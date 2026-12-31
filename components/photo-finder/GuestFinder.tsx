'use client';

import { useCallback, useEffect, useState } from 'react';
import PhotoFinder from '@/components/photo-finder/PhotoFinder';
import { readCode, showCode } from '@/lib/photo-links';

/** For people without a login: the event code first, then the selfie. */
export default function GuestFinder({ code: given }: { code: string }) {
  const [typed, setTyped] = useState(given);
  const [guest, setGuest] = useState<{ code: string; event: string } | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(given !== '');

  const check = useCallback(async (value: string) => {
    const code = readCode(value);
    setProblem('');
    if (!code) {
      setBusy(false);
      setProblem('The code has 8 letters and numbers. You find it on the event poster.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/find-photos/guest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
      const data = await res.json().catch(() => null);
      if (res.ok && data) setGuest({ code, event: data.event });
      else setProblem(data?.error || 'The code could not be checked. Please try again.');
    } catch {
      setProblem('The code could not be checked. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (given) void check(given);
  }, [given, check]);

  if (guest) return <PhotoFinder guest={guest} />;
  return (
    <form
      className="mx-auto max-w-lg rounded-2xl bg-white p-5 text-center shadow-lg"
      onSubmit={(e) => {
        e.preventDefault();
        void check(typed);
      }}
    >
      <label htmlFor="photo-code" className="block text-lg font-bold text-gray-900">Event code</label>
      <p id="photo-code-help" className="mt-1 text-sm text-gray-700">It is on the event poster, next to the QR code.</p>
      <input
        id="photo-code"
        value={typed}
        onChange={(e) => setTyped(e.target.value.toUpperCase())}
        placeholder={showCode('ABCD2345')}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={12}
        aria-describedby="photo-code-help"
        className="mt-4 h-12 w-full max-w-64 rounded-xl border border-gray-400 bg-white text-center font-mono text-xl tracking-widest text-gray-900 placeholder:text-gray-400"
      />
      {problem && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{problem}</p>}
      <div className="mt-4">
        <button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{busy ? 'Checking' : 'Continue'}</button>
      </div>
    </form>
  );
}
