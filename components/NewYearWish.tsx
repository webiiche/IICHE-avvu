'use client';

import { useEffect, useState } from 'react';
import { startFireworks } from '@/lib/fireworks';
import { formatCountdown, isTyping, newYearMoment } from '@/lib/new-year-theme';
import { loadPortalShell } from '@/lib/portal-shell';

const SEEN_KEY = 'portal-new-year-wish-2027';

type Member = { id: string; name: string };

function hasSeen(id: string): boolean {
  try {
    return localStorage.getItem(`${SEEN_KEY}:${id}`) !== null;
  } catch {
    return false;
  }
}

/**
 * New Year on the dashboard (styles: app/new-year-theme.css): a countdown on 31 December, fireworks at
 * midnight, and a wish by name on 1 January until the member clicks Thank you. All in IST, and only
 * where the New Year theme shows, so never over a form being filled in.
 */
export default function NewYearWish() {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [greeting, setGreeting] = useState(false);
  const [wish, setWish] = useState<Member | null>(null);

  useEffect(() => {
    let timer = 0;
    let ended = false;
    let member: Member | null = null;
    let loading = false;
    let nextLoad = 0;
    let countedDown = false;
    let celebrated = false;
    let wishFrom = 0;
    let stopFireworks = () => {};

    const loadMember = () => {
      if (member || loading || Date.now() < nextLoad) return;
      loading = true;
      loadPortalShell()
        .then((shell) => {
          const id = shell?.profile?.id;
          if (id) member = { id, name: String(shell?.profile?.name || '').trim() };
        })
        .catch(() => {})
        .finally(() => {
          loading = false;
          nextLoad = Date.now() + 60_000;
        });
    };

    const tick = () => {
      window.clearTimeout(timer);
      if (ended) return;
      const { phase, secondsLeft: left } = newYearMoment();
      if (phase === 'over') {
        setSecondsLeft(0);
        return;
      }
      if (phase === 'before') {
        timer = window.setTimeout(tick, 60_000);
        return;
      }
      // On to the next full second, so the numbers change on time.
      timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5);

      const themed = document.documentElement.hasAttribute('data-newyear');
      setSecondsLeft(phase === 'countdown' && themed ? left : 0);
      if (document.hidden) return;
      // Asked for during the countdown, so open pages do not all ask the database at midnight.
      loadMember();
      if (phase === 'countdown') {
        countedDown = true;
        return;
      }
      if (!themed) return;

      if (!celebrated) {
        if (!countedDown) {
          if (!member) return;
          if (hasSeen(member.id)) {
            ended = true;
            return;
          }
        }
        celebrated = true;
        wishFrom = Date.now() + (countedDown ? 6000 : 1200);
        if (countedDown) setGreeting(true);
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          stopFireworks = startFireworks(countedDown ? 14 : 8, 8999);
        }
      }
      if (Date.now() < wishFrom) return;
      setGreeting(false);
      // Wait for someone who is typing, so the wish does not take their next key press.
      if (!member || isTyping()) return;
      ended = true;
      if (!hasSeen(member.id)) setWish(member);
    };

    tick();
    // The installed phone app can stay open overnight and come back without reloading.
    document.addEventListener('visibilitychange', tick);
    return () => {
      ended = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
      stopFireworks();
    };
  }, []);

  const close = () => {
    try {
      if (wish) localStorage.setItem(`${SEEN_KEY}:${wish.id}`, '1');
    } catch {}
    setWish(null);
  };

  return (
    <>
      {secondsLeft > 10 && (
        <div className="new-year-countdown" role="timer">
          2027 in <strong>{formatCountdown(secondsLeft)}</strong>
        </div>
      )}
      {secondsLeft > 0 && secondsLeft <= 10 && (
        <div key={secondsLeft} className="new-year-big" role="timer">{secondsLeft}</div>
      )}
      {greeting && <div className="new-year-big is-greeting" role="status">Happy New Year 2027!</div>}
      {wish && (
        <>
          <div className="new-year-dim" />
          <div role="dialog" aria-modal="true" aria-labelledby="new-year-wish-title" className="new-year-wish">
            <div className="new-year-wish-card">
              <div className="new-year-wish-year" aria-hidden>2027</div>
              <h2 id="new-year-wish-title" className="new-year-wish-title">
                Happy New Year{wish.name ? ',' : '!'}
                {wish.name && <span>{wish.name}!</span>}
              </h2>
              <p className="new-year-wish-text">Wishing you good health, good friends and a great year ahead.</p>
              <button type="button" autoFocus onClick={close} className="new-year-wish-button">Thank you</button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
