'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

/**
 * One-time "Hi" popup for Surya Prakash K.
 * After OK is clicked, it is not shown again on this device.
 */
const TARGET_NAME = 'surya prakash k';
const STORAGE_KEY = 'dashboard-hi-popup-surya-prakash-k';

function isSuryaPrakash(profileName: string, authMetadata: Record<string, unknown> | undefined) {
  const normalizedProfileName = profileName.replace(/\s+/g, ' ').trim().toLocaleLowerCase();
  if (normalizedProfileName === TARGET_NAME) return true;
  if (normalizedProfileName.includes('surya') && normalizedProfileName.includes('prakash')) return true;

  const metadataName = String(
    authMetadata?.full_name ||
      authMetadata?.name ||
      authMetadata?.display_name ||
      '',
  )
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase();
  return metadataName === TARGET_NAME ||
    (metadataName.includes('surya') && metadataName.includes('prakash'));
}

type ConfettiPiece = { id: number; color: string; left: number; delay: number };

export default function ThanksPopup() {
  const supabase = useMemo(() => createClient(), []);
  const [name, setName] = useState('');
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [confetti, setConfetti] = useState<ConfettiPiece[]>([]);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === 'done') return;
    } catch {}
    let cancelled = false;
    void (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data: profile } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', user.id)
        .maybeSingle();
      if (cancelled) return;
      const profileName = String((profile as { name?: string } | null)?.name || '').trim();
      if (!isSuryaPrakash(profileName, user.user_metadata)) return;
      setName(profileName || 'Surya Prakash K');
      setVisible(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  if (!visible) return null;

  function dismiss() {
    try {
      window.localStorage.setItem(STORAGE_KEY, 'done');
    } catch {
      /* storage blocked: still let them through */
    }
    const colors = ['#7dd3c0', '#6366f1', '#a855f7', '#ec4899', '#facc15'];
    setConfetti(
      Array.from({ length: 26 }, (_, i) => ({
        id: i,
        color: colors[i % colors.length],
        left: 46 + Math.random() * 8,
        delay: Math.random() * 0.15,
      })),
    );
    setClosing(true);
    window.setTimeout(() => setVisible(false), 500);
  }

  return (
    <div
      className={`thanks-overlay fixed inset-0 z-[200] flex items-center justify-center p-4 ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Hi ${name}`}
    >
      <div className={`thanks-wrap ${closing ? 'is-closing' : ''}`}>
        <span className="thanks-orb thanks-orb-left" aria-hidden />
        <span className="thanks-orb thanks-orb-right" aria-hidden />
        {['✨', '⭐', '🎉', '✨', '💫', '🎊'].map((s, i) => (
          <span key={i} className={`thanks-sparkle thanks-sparkle-${i}`} aria-hidden>
            {s}
          </span>
        ))}
        <div className="thanks-border">
          <div className="thanks-card">
            <span className="thanks-date">Dashboard</span>
            <span className="thanks-emoji">👋</span>
            <div className="thanks-title">
              Hi,
              <span className="thanks-name">{name}</span>
            </div>
            <p className="thanks-sub">
              Welcome to your dashboard.
            </p>
            <button type="button" onClick={dismiss} className="thanks-btn">
              OK
            </button>
            {confetti.map((c) => (
              <span
                key={c.id}
                className="thanks-confetti"
                style={{ background: c.color, left: `${c.left}%`, animationDelay: `${c.delay}s` }}
                aria-hidden
              />
            ))}
          </div>
        </div>
      </div>

      <style jsx global>{`
        .thanks-overlay {
          background: rgba(5, 8, 14, 0.62);
          backdrop-filter: blur(6px);
          animation: thanksOverlayIn 0.5s ease both;
        }
        .thanks-overlay.is-closing { animation: thanksOverlayOut 0.45s ease both; }
        .thanks-wrap {
          position: relative;
          animation: thanksPopIn 0.65s cubic-bezier(0.2, 1.4, 0.4, 1) both;
        }
        .thanks-wrap.is-closing { animation: thanksPopOut 0.4s ease both; }
        .thanks-border {
          position: relative;
          padding: 2px;
          border-radius: 28px;
          background: linear-gradient(135deg, #7dd3c0, #6366f1, #a855f7, #ec4899, #7dd3c0);
          background-size: 300% 300%;
          animation: thanksBorderShift 6s linear infinite;
        }
        .thanks-card {
          position: relative;
          width: min(86vw, 400px);
          border-radius: 26px;
          padding: 34px 28px 26px;
          background: linear-gradient(160deg, rgba(18, 26, 43, 0.97), rgba(10, 14, 24, 0.98));
          overflow: hidden;
          text-align: center;
        }
        .thanks-card::after {
          content: '';
          position: absolute;
          inset: 0;
          background: radial-gradient(420px 220px at 50% -40%, rgba(125, 211, 192, 0.16), transparent 65%);
          pointer-events: none;
        }
        .thanks-date {
          display: inline-block;
          font-size: 11px;
          letter-spacing: 1.5px;
          text-transform: uppercase;
          color: #9fb4c9;
          border: 1px solid rgba(148, 163, 184, 0.25);
          border-radius: 999px;
          padding: 4px 12px;
          margin-bottom: 20px;
        }
        .thanks-emoji {
          font-size: 44px;
          display: block;
          margin-bottom: 10px;
          animation: thanksBounceIn 1s 0.15s cubic-bezier(0.2, 1.6, 0.4, 1) both,
            thanksFloaty 3.2s 1.2s ease-in-out infinite;
        }
        .thanks-title {
          font-size: 24px;
          font-weight: 800;
          letter-spacing: -0.3px;
          line-height: 1.25;
          color: #e5e7eb;
        }
        .thanks-name {
          display: block;
          margin-top: 6px;
          font-size: 30px;
          font-weight: 900;
          letter-spacing: -0.5px;
          background: linear-gradient(90deg, #7dd3c0, #6366f1, #a855f7, #ec4899);
          background-size: 250% auto;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          animation: thanksShimmer 5s linear infinite;
        }
        .thanks-sub {
          margin-top: 14px;
          font-size: 13.5px;
          line-height: 1.55;
          color: #9ca9bd;
        }
        .thanks-btn {
          margin-top: 26px;
          width: 100%;
          border: 0;
          cursor: pointer;
          border-radius: 16px;
          padding: 14px;
          font-size: 15px;
          font-weight: 800;
          letter-spacing: 0.3px;
          color: #06121b;
          background: linear-gradient(90deg, #7dd3c0, #8ff0dc);
          box-shadow: 0 10px 30px rgba(125, 211, 192, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.6);
          transition: transform 0.15s ease, box-shadow 0.2s ease;
          animation: thanksBtnGlow 2.4s ease-in-out infinite;
        }
        .thanks-btn:hover { transform: translateY(-2px) scale(1.02); }
        .thanks-btn:active { transform: scale(0.97); }
        .thanks-sparkle {
          position: absolute;
          font-size: 18px;
          opacity: 0;
          animation: thanksRise 3.4s ease-in-out infinite;
          pointer-events: none;
          filter: drop-shadow(0 0 6px rgba(125, 211, 192, 0.6));
        }
        .thanks-sparkle-0 { left: -34px; bottom: 12%; animation-delay: 0s; }
        .thanks-sparkle-1 { left: -18px; bottom: 34%; animation-delay: 0.8s; font-size: 14px; }
        .thanks-sparkle-2 { left: -40px; bottom: 58%; animation-delay: 1.6s; }
        .thanks-sparkle-3 { right: -32px; bottom: 18%; animation-delay: 0.4s; }
        .thanks-sparkle-4 { right: -20px; bottom: 46%; animation-delay: 1.2s; font-size: 15px; }
        .thanks-sparkle-5 { right: -42px; bottom: 68%; animation-delay: 2s; }
        .thanks-orb {
          position: absolute;
          width: 130px;
          height: 130px;
          border-radius: 50%;
          filter: blur(42px);
          opacity: 0.55;
          pointer-events: none;
        }
        .thanks-orb-left { left: -90px; top: 18%; background: #6366f1; animation: thanksOrbPulse 4s ease-in-out infinite; }
        .thanks-orb-right { right: -90px; bottom: 14%; background: #7dd3c0; animation: thanksOrbPulse 4s 2s ease-in-out infinite; }
        .thanks-confetti {
          position: absolute;
          top: 42%;
          width: 8px;
          height: 8px;
          border-radius: 2px;
          pointer-events: none;
          animation: thanksBurst 1s ease-out forwards;
        }
        @keyframes thanksOverlayIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes thanksOverlayOut { from { opacity: 1; } to { opacity: 0; } }
        @keyframes thanksPopIn { from { opacity: 0; transform: scale(0.82) translateY(26px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes thanksPopOut { from { opacity: 1; transform: scale(1); } to { opacity: 0; transform: scale(0.88) translateY(14px); } }
        @keyframes thanksBorderShift { 0% { background-position: 0% 50%; } 100% { background-position: 300% 50%; } }
        @keyframes thanksShimmer { to { background-position: 250% center; } }
        @keyframes thanksFloaty { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
        @keyframes thanksBounceIn { from { opacity: 0; transform: scale(0.3); } 60% { transform: scale(1.15); } to { opacity: 1; transform: scale(1); } }
        @keyframes thanksRise {
          0% { opacity: 0; transform: translateY(10px) scale(0.6) rotate(0deg); }
          25% { opacity: 1; }
          70% { opacity: 0.9; }
          100% { opacity: 0; transform: translateY(-90px) scale(1.1) rotate(18deg); }
        }
        @keyframes thanksOrbPulse { 0%, 100% { opacity: 0.35; transform: scale(1); } 50% { opacity: 0.7; transform: scale(1.25); } }
        @keyframes thanksBtnGlow {
          0%, 100% { box-shadow: 0 10px 30px rgba(125, 211, 192, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.6); }
          50% { box-shadow: 0 10px 42px rgba(125, 211, 192, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.6); }
        }
        @keyframes thanksBurst {
          0% { opacity: 1; transform: translate(-50%, -50%) rotate(0deg) translateY(0); }
          100% { opacity: 0; transform: translate(-50%, -50%) rotate(720deg) translateY(-140px); }
        }
      `}</style>
    </div>
  );
}
