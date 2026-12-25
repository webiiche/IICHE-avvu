'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatPortalDateTime } from '@/lib/portal-date';
import { createClient } from '@/lib/supabase/client';

type Gift = { id: string; message: string; to_everyone: boolean; created_at: string; is_new: boolean };
type Person = { id: string; name: string; username: string | null };
type Step = 'home' | 'pick' | 'write' | 'sent';

const REFRESH_MS = 10 * 60_000;
const EVERYONE: Person = { id: '', name: 'Everyone', username: null };

/** The Christmas gift box: the greeting, gifts received, and sending a gift. The database never sends the sender's name here. */
export default function ChristmasGift({ open, onClose }: { open: boolean; onClose: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [step, setStep] = useState<Step>('home');
  const [to, setTo] = useState<Person>(EVERYONE);
  const [search, setSearch] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase.rpc('get_my_christmas_gifts');
    if (Array.isArray(data)) setGifts(data as Gift[]);
  }, [supabase]);

  // Look for new gifts every ten minutes while the page is on the screen. Every open portal page does this,
  // so switching back to the tab must not ask again sooner.
  const lastCheck = useRef(0);
  useEffect(() => {
    const check = () => {
      if (document.hidden || Date.now() - lastCheck.current < REFRESH_MS - 1000) return;
      lastCheck.current = Date.now();
      void load();
    };
    check();
    const timer = window.setInterval(check, REFRESH_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [load]);

  // The green dot on the gift box (app/christmas-theme.css).
  const hasNew = gifts.some((g) => g.is_new);
  useEffect(() => {
    document.documentElement.toggleAttribute('data-gift-new', hasNew);
    return () => document.documentElement.removeAttribute('data-gift-new');
  }, [hasNew]);

  useEffect(() => {
    if (!open) return;
    setStep('home');
    setError('');
    void load();
  }, [open, load]);

  const close = useCallback(() => {
    const newest = gifts[0]?.created_at;
    if (step === 'home' && hasNew && newest) {
      setGifts((list) => list.map((g) => ({ ...g, is_new: false })));
      void supabase.rpc('open_christmas_gifts', { p_until: newest }).then(() => {});
    }
    onClose();
  }, [gifts, hasNew, onClose, step, supabase]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [close, open]);

  if (!open) return null;

  const startSending = async () => {
    if (hasNew && gifts[0]) {
      void supabase.rpc('open_christmas_gifts', { p_until: gifts[0].created_at }).then(() => {});
      setGifts((list) => list.map((g) => ({ ...g, is_new: false })));
    }
    setStep('pick');
    setSearch('');
    setError('');
    if (people) return;
    const { data, error: failed } = await supabase.rpc('get_christmas_gift_people');
    if (failed || !Array.isArray(data)) setError('The names could not be loaded. Please try again.');
    else setPeople(data as Person[]);
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !text.trim()) return;
    setBusy(true);
    setError('');
    const { error: failed } = await supabase.rpc('send_christmas_gift', { p_to: to.id || null, p_message: text.trim() });
    setBusy(false);
    if (failed) {
      setError(failed.message || 'The gift was not sent. Please try again.');
      return;
    }
    setText('');
    setStep('sent');
    void load();
  };

  const word = search.trim().toLowerCase();
  const found = [EVERYONE, ...(people || [])].filter((p) => `${p.name} ${p.username || ''}`.toLowerCase().includes(word));

  return (
    <div
      className="xmas-gift-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Christmas gift"
      onClick={(event) => {
        // A half-written message is not lost by a click outside the card.
        if (event.target === event.currentTarget && !text.trim()) close();
      }}
    >
      <div className="xmas-gift-card">
        <button type="button" className="xmas-gift-card-close" aria-label="Close" onClick={close}>
          ✕
        </button>
        {step === 'home' && (
          <>
            <div className="xmas-gift-card-bow" aria-hidden="true">
              <svg width="72" height="48" viewBox="0 0 120 80" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="xmasGiftCardBow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#ff7d92" />
                    <stop offset="1" stopColor="#8f0a22" />
                  </linearGradient>
                </defs>
                <polygon points="52,42 30,76 44,66 56,78" fill="#8f0a22" />
                <polygon points="68,42 90,76 76,66 64,78" fill="#8f0a22" />
                <path d="M56 38 C34 10 6 16 10 34 C13 50 38 52 56 44 Z" fill="url(#xmasGiftCardBow)" stroke="#7d0a20" strokeWidth="1.6" />
                <path d="M64 38 C86 10 114 16 110 34 C107 50 82 52 64 44 Z" fill="url(#xmasGiftCardBow)" stroke="#7d0a20" strokeWidth="1.6" />
                <rect x="50" y="30" width="20" height="22" rx="8" fill="#a30d29" stroke="#5c0515" strokeWidth="1.5" />
              </svg>
            </div>
            <h2 className="xmas-gift-card-title">Merry Christmas!</h2>
            <p className="xmas-gift-card-text">
              Wishing you a Christmas filled with warmth, laughter and new beginnings.
            </p>
            <p className="xmas-gift-card-text">
              Thank you for being part of the IIChE AVVU SC family. May your holidays be joyful and
              your New Year bright!
            </p>
            <p className="xmas-gift-card-sign">— WEB DEVELOPMENT TEAM —</p>
            {gifts.length > 0 && (
              <div className="xmas-gift-list">
                <h3>Gifts for you ({gifts.length})</h3>
                {gifts.map((g) => (
                  <div key={g.id} className={`xmas-gift-message${g.is_new ? ' is-new' : ''}`}>
                    <p>{g.message}</p>
                    <small>{g.to_everyone ? 'To everyone' : 'To you'} · {formatPortalDateTime(g.created_at)}</small>
                  </div>
                ))}
              </div>
            )}
            <button type="button" className="xmas-gift-card-ok" onClick={() => void startSending()}>
              Send a gift
            </button>
            <button type="button" className="xmas-gift-link" onClick={close}>Close</button>
          </>
        )}

        {step === 'pick' && (
          <>
            <h2 className="xmas-gift-card-title">Send a gift</h2>
            <label className="xmas-gift-label" htmlFor="xmas-gift-search">Send to</label>
            <input
              id="xmas-gift-search"
              autoFocus
              autoComplete="off"
              placeholder="Search a name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="xmas-gift-input"
            />
            <ul className="xmas-gift-people">
              {found.map((p) => (
                <li key={p.id || 'everyone'}>
                  <button type="button" onClick={() => { setTo(p); setStep('write'); setError(''); }}>
                    {p.id ? p.name : <strong>Everyone</strong>}{p.username ? ` (${p.username})` : ''}
                  </button>
                </li>
              ))}
              {!people && !error && <li className="xmas-gift-note">Loading names…</li>}
              {people && found.length === 0 && <li className="xmas-gift-note">No one by that name</li>}
            </ul>
            {error && <p role="alert" className="xmas-gift-error">{error}</p>}
            <button type="button" className="xmas-gift-link" onClick={() => setStep('home')}>Back</button>
          </>
        )}

        {step === 'write' && (
          <form onSubmit={(e) => void send(e)}>
            <h2 className="xmas-gift-card-title">Send a gift</h2>
            <p className="xmas-gift-row">
              <span>To <strong>{to.name}</strong></span>
              <button type="button" className="xmas-gift-link" onClick={() => void startSending()}>Change</button>
            </p>
            <p className="xmas-gift-row">
              <span><strong>Anonymous</strong><br />{to.id ? to.name : 'They'} won&apos;t see your name.</span>
            </p>
            <label className="xmas-gift-label" htmlFor="xmas-gift-text">Your message</label>
            <textarea
              id="xmas-gift-text"
              autoFocus
              rows={4}
              maxLength={500}
              placeholder="Write something kind"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="xmas-gift-input"
            />
            <p className="xmas-gift-count">{text.length}/500</p>
            {error && <p role="alert" className="xmas-gift-error">{error}</p>}
            <button type="submit" disabled={busy || !text.trim()} className="xmas-gift-card-ok">{busy ? 'Sending…' : 'Send gift'}</button>
          </form>
        )}

        {step === 'sent' && (
          <>
            <h2 className="xmas-gift-card-title">Gift sent!</h2>
            <p className="xmas-gift-card-text" role="status">
              Your message is now in {to.id ? `${to.name}'s` : "everyone's"} gift box.
            </p>
            <button type="button" className="xmas-gift-card-ok" onClick={() => void startSending()}>Send another gift</button>
            <button type="button" className="xmas-gift-link" onClick={close}>Close</button>
          </>
        )}
      </div>
    </div>
  );
}
