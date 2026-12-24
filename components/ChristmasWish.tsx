'use client';

import { useEffect, useState } from 'react';
import { isChristmasDay } from '@/lib/christmas-theme';
import { loadPortalShell } from '@/lib/portal-shell';

const SEEN_KEY = 'portal-christmas-wish-2026';

/** Wishes each member by name on 25 December (IST) until they click Thank you. */
export default function ChristmasWish() {
  const [member, setMember] = useState<{ id: string; name: string } | null>(null);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    let active = true;
    let shown = false;
    const check = () => {
      if (shown || document.hidden || !isChristmasDay()) return;
      loadPortalShell()
        .then((shell) => {
          const id = shell?.profile?.id;
          if (!active || shown || !id) return;
          try {
            if (localStorage.getItem(`${SEEN_KEY}:${id}`)) return;
          } catch {}
          shown = true;
          setMember({ id, name: String(shell?.profile?.name || '').trim() });
        })
        .catch(() => {});
    };
    check();
    // The installed phone app can stay open overnight and come back without reloading.
    document.addEventListener('visibilitychange', check);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  if (!member) return null;

  const close = () => {
    try {
      localStorage.setItem(`${SEEN_KEY}:${member.id}`, '1');
    } catch {}
    setClosing(true);
    window.setTimeout(() => setMember(null), 300);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="christmas-wish-title"
      className={`christmas-wish fixed inset-0 z-[9000] flex items-center justify-center p-4 ${closing ? 'is-closing' : ''}`}
    >
      <div className="christmas-wish-card">
        <div className="christmas-wish-tree" aria-hidden>🎄</div>
        <h2 id="christmas-wish-title" className="christmas-wish-title">
          Merry Christmas{member.name ? ',' : '!'}
          {member.name && <span className="christmas-wish-name">{member.name}!</span>}
        </h2>
        <button type="button" autoFocus onClick={close} className="christmas-wish-button">
          Thank you
        </button>
      </div>

      <style jsx global>{`
        .christmas-wish {
          background: rgba(4, 12, 10, 0.72);
          backdrop-filter: blur(5px);
          animation: christmasWishFade 0.3s ease both;
          transition: opacity 0.3s ease;
        }
        .christmas-wish.is-closing { animation: none; opacity: 0; pointer-events: none; }
        .christmas-wish-card {
          width: min(100%, 400px);
          padding: 32px 24px 24px;
          text-align: center;
          border-radius: 24px;
          border: 2px solid #f5c451;
          background: linear-gradient(165deg, #a30d29, #5c0515);
          box-shadow: 0 24px 70px rgba(0, 0, 0, 0.55);
          animation: christmasWishPop 0.45s cubic-bezier(0.2, 1.3, 0.4, 1) both;
        }
        .christmas-wish-tree { font-size: 64px; line-height: 1.1; }
        .christmas-wish-title { margin-top: 14px; font-size: 24px; font-weight: 700; line-height: 1.3; color: #f5c451; }
        .christmas-wish-name { display: block; margin-top: 4px; font-size: 30px; font-weight: 800; color: #f5c451; overflow-wrap: anywhere; }
        .christmas-wish-button {
          margin-top: 26px;
          width: 100%;
          padding: 13px;
          border-radius: 14px;
          font-size: 16px;
          font-weight: 700;
          color: #4a0412;
          background: #f5c451;
        }
        .christmas-wish-button:hover { background: #ffd876; }
        .christmas-wish-button:focus-visible { outline: 3px solid #ffffff; outline-offset: 2px; }
        @media (max-width: 480px) { .christmas-wish-card { width: min(100%, 310px); } }
        @keyframes christmasWishFade { from { opacity: 0; } }
        @keyframes christmasWishPop { from { opacity: 0; transform: scale(0.88) translateY(20px); } }
        @media (prefers-reduced-motion: reduce) {
          .christmas-wish, .christmas-wish-card { animation: none; }
        }
      `}</style>
    </div>
  );
}
