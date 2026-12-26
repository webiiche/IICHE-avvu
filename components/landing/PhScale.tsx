'use client';

import { useEffect, useRef } from 'react';

/** How far down the page you are, as pH: 1 at the top, 14 at the end. The page colours follow the same scale. */
export default function PhScale() {
  const ref = useRef<HTMLDivElement>(null);
  const value = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const page = document.documentElement;
      const part = Math.min(1, Math.max(0, window.scrollY / Math.max(1, page.scrollHeight - window.innerHeight)));
      ref.current?.style.setProperty('--at', String(part));
      if (value.current) value.current.textContent = (1 + part * 13).toFixed(1);
    };
    const onScroll = () => {
      raf ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div ref={ref} className="lp-ph" aria-hidden>
      <div className="lp-ph-tube" />
      <div className="lp-ph-mark">pH <span ref={value}>1.0</span></div>
    </div>
  );
}
