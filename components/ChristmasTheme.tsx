'use client';

import { useEffect, useState } from 'react';
import { isChristmasThemeActive } from '@/lib/christmas-theme';

/**
 * Christmas theme effects (additive only — see app/christmas-theme.css for
 * the stylesheet half). This component handles the two bits CSS cannot do:
 * the falling snow canvas and the gift box placed after "SC" in the portal
 * title. It only runs inside the seasonal window (lib/christmas-theme.ts);
 * outside it, it renders nothing and cleans up after itself, leaving the
 * original portal exactly as it was.
 */

const GIFT_AFTER_SC_ID = 'xmas-gift-after-sc';
const SNOW_CANVAS_ID = 'xmas-snow';

const GIFT_SVG = `<svg width='100%' height='100%' viewBox='0 0 120 112' xmlns='http://www.w3.org/2000/svg'><defs><linearGradient id='giftBoxXmas' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#f2556e'/><stop offset='.5' stop-color='#c8102e'/><stop offset='1' stop-color='#7d0a20'/></linearGradient><linearGradient id='giftLidXmas' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#ff8296'/><stop offset='1' stop-color='#c8102e'/></linearGradient><linearGradient id='giftGoldXmas' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#ffe9a8'/><stop offset='.5' stop-color='#f5c451'/><stop offset='1' stop-color='#b45309'/></linearGradient></defs><ellipse cx='60' cy='104' rx='40' ry='6' fill='#000000' opacity='.38'/><polygon points='22,42 30,30 92,30 100,42' fill='url(#giftLidXmas)'/><polygon points='44,30 56,30 56,42 44,42' fill='url(#giftGoldXmas)'/><polygon points='64,30 76,30 78,42 66,42' fill='url(#giftGoldXmas)' opacity='.85'/><rect x='20' y='42' width='82' height='58' rx='3' fill='url(#giftBoxXmas)'/><rect x='20' y='42' width='16' height='58' fill='#ffffff' opacity='.14'/><rect x='84' y='42' width='18' height='58' fill='#000000' opacity='.18'/><rect x='52' y='42' width='16' height='58' fill='url(#giftGoldXmas)'/><rect x='16' y='34' width='90' height='13' rx='3' fill='url(#giftLidXmas)' stroke='#7d0a20' stroke-width='1.2'/><rect x='52' y='34' width='16' height='13' fill='url(#giftGoldXmas)'/><path d='M58 32 C42 14 20 18 24 28 C27 36 46 36 58 38 Z' fill='url(#giftBoxXmas)' stroke='#7d0a20' stroke-width='1.4'/><path d='M62 32 C78 14 100 18 96 28 C93 36 74 36 62 38 Z' fill='url(#giftBoxXmas)' stroke='#7d0a20' stroke-width='1.4'/><path d='M56 31 C47 23 36 24 35 30 C37 35 48 35 56 34 Z' fill='#ff8fa3' opacity='.8'/><path d='M64 31 C73 23 84 24 85 30 C83 35 72 35 64 34 Z' fill='#ff8fa3' opacity='.8'/><circle cx='60' cy='31' r='7' fill='#a30d29' stroke='#5c0515' stroke-width='1.2'/><ellipse cx='57' cy='28' rx='2.5' ry='3.5' fill='#ffffff' opacity='.55'/></svg>`;

/** React marks an element once it has taken it over from the server's HTML. */
function isReactReady(element: Element): boolean {
  return Object.keys(element).some((key) => key.startsWith('__reactProps$'));
}

function ensureGiftAfterSC(onGiftClick?: () => void): void {
  const title = document.querySelector<HTMLAnchorElement>('a[href="/dashboard"]');
  if (!title || title.querySelector(`#${GIFT_AFTER_SC_ID}`)) return;
  // Changing the title any earlier makes React throw the page away and draw it all again.
  if (!isReactReady(title)) return;
  title.style.position = 'relative';
  const gift = document.createElement('span');
  gift.id = GIFT_AFTER_SC_ID;
  gift.setAttribute('role', 'button');
  gift.setAttribute('aria-label', 'Open Christmas gift');
  gift.title = 'Open your Christmas gift';
  gift.innerHTML = GIFT_SVG;
  gift.style.cssText =
    'position:absolute;right:-44px;top:-2px;width:42px;height:39px;z-index:60;pointer-events:auto;cursor:pointer;line-height:0;transform:rotate(-3deg);filter:drop-shadow(0 5px 6px rgba(0,0,0,.45))';
  gift.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    gift.classList.remove('xmas-gift-bounce');
    void gift.offsetWidth;
    gift.classList.add('xmas-gift-bounce');
    window.setTimeout(() => onGiftClick?.(), 380);
  });
  title.appendChild(gift);
}

function removeGiftAfterSC(): void {
  document.getElementById(GIFT_AFTER_SC_ID)?.remove();
}

export default function ChristmasTheme() {
  const [giftOpen, setGiftOpen] = useState(false);

  useEffect(() => {
    if (!isChristmasThemeActive()) {
      setGiftOpen(false);
      delete document.documentElement.dataset.christmas;
      removeGiftAfterSC();
      document.getElementById(SNOW_CANVAS_ID)?.remove();
      return;
    }

    document.documentElement.dataset.christmas = 'true';
    document.documentElement.setAttribute('data-portal-theme', 'dark');

    const openGift = () => setGiftOpen(true);
    ensureGiftAfterSC(openGift);
    // The dashboard header re-renders on navigation/presence updates and can
    // drop the injected gift; re-add it whenever the title link is present.
    const observer = new MutationObserver(() => ensureGiftAfterSC(openGift));
    observer.observe(document.body, { childList: true, subtree: true });
    // Nothing changes on the page when React finishes starting, so look again shortly after.
    const retries = [500, 1500, 4000].map((ms) => window.setTimeout(() => ensureGiftAfterSC(openGift), ms));

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return () => {
        retries.forEach((id) => window.clearTimeout(id));
        observer.disconnect();
        removeGiftAfterSC();
        delete document.documentElement.dataset.christmas;
      };
    }

    const canvas = document.createElement('canvas');
    canvas.id = SNOW_CANVAS_ID;
    canvas.style.cssText =
      'position:fixed;inset:0;pointer-events:none;z-index:9999';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    let raf = 0;
    if (ctx) {
      const resize = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      };
      resize();
      window.addEventListener('resize', resize);

      const flakes = Array.from({ length: 45 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.6 + 0.6,
        s: Math.random() * 0.7 + 0.25,
      }));

      // About 30 frames a second is enough for snow and halves the drawing work.
      let lastDraw = 0;
      const loop = (time = 0) => {
        raf = requestAnimationFrame(loop);
        if (time && time - lastDraw < 30) return;
        lastDraw = time;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(255,255,255,.65)';
        for (const flake of flakes) {
          ctx.beginPath();
          ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
          ctx.fill();
          flake.y += flake.s * 2;
          if (flake.y > canvas.height) {
            flake.y = -4;
            flake.x = Math.random() * canvas.width;
          }
        }
      };
      loop();

      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', resize);
        retries.forEach((id) => window.clearTimeout(id));
        observer.disconnect();
        canvas.remove();
        removeGiftAfterSC();
        delete document.documentElement.dataset.christmas;
      };
    }

    return () => {
      retries.forEach((id) => window.clearTimeout(id));
        observer.disconnect();
      canvas.remove();
      removeGiftAfterSC();
      delete document.documentElement.dataset.christmas;
    };
  }, []);

  if (!giftOpen) return null;

  const closeGift = () => setGiftOpen(false);

  return (
    <div
      className="xmas-gift-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Christmas gift"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeGift();
      }}
    >
      <div className="xmas-gift-card">
        <div className="xmas-gift-card-inner" aria-hidden="true" />
        <button type="button" className="xmas-gift-card-close" aria-label="Close" onClick={closeGift}>
          ✕
        </button>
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
        <button type="button" className="xmas-gift-card-ok" onClick={closeGift}>
          Close Gift
        </button>
      </div>
    </div>
  );
}
