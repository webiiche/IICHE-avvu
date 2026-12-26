'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';

export type Picture = { id: string; src: string; title: string; text: string; href: string | null };

const SECONDS = 6;

export default function Photos({ pictures }: { pictures: Picture[] }) {
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const touch = useRef(0);
  const shown = pictures.filter((picture) => !missing.includes(picture.id));
  const index = shown.length ? now % shown.length : 0;

  useEffect(() => {
    setPlaying(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  // Starts again after every change, so a picture someone picked stays for its full time.
  useEffect(() => {
    if (!playing || shown.length < 2) return;
    const timer = window.setTimeout(() => {
      const spot = box.current?.getBoundingClientRect();
      const seen = spot && spot.bottom > 0 && spot.top < window.innerHeight && !document.hidden;
      setNow((i) => (seen ? (i + 1) % shown.length : i + shown.length));
    }, SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [now, playing, shown.length]);

  if (!shown.length) return null;
  const go = (by: number) => setNow((index + by + shown.length) % shown.length);
  const current = shown[index];

  return (
    <div ref={box} className="lp-show" role="group" aria-roledescription="slideshow" aria-label="Photos and posters">
      <div
        className="lp-stage"
        onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          const moved = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(moved) > 45) go(moved < 0 ? 1 : -1);
        }}
      >
        {shown.map((picture, i) => {
          // Only the picture on the screen and its neighbours are downloaded.
          const near = [0, 1, shown.length - 1].includes((i - index + shown.length) % shown.length);
          return near && (
            <figure key={picture.id} className={i === index ? 'is-on' : ''} aria-hidden={i !== index}>
              <Image src={picture.src} alt="" fill sizes="40px" quality={30} className="lp-behind" />
              <Image src={picture.src} alt={picture.title || 'Photo from the chapter'} fill sizes="(max-width: 1240px) 100vw, 1200px" className="lp-photo" onError={() => setMissing((ids) => [...ids, picture.id])} />
            </figure>
          );
        })}
      </div>
      <div className="lp-show-bar">
        <div className="min-w-0 flex-1">
          {current.title && <p className="lp-show-title">{current.href ? <a href={current.href}>{current.title}</a> : current.title}</p>}
          {current.text && <p>{current.text}</p>}
        </div>
        {shown.length > 1 && (
          <div className="lp-show-buttons">
            <button type="button" onClick={() => go(-1)} aria-label="Previous picture"><ChevronLeft aria-hidden /></button>
            <span>{index + 1} of {shown.length}</span>
            <button type="button" onClick={() => go(1)} aria-label="Next picture"><ChevronRight aria-hidden /></button>
            <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause the slideshow' : 'Play the slideshow'}>{playing ? <Pause aria-hidden /> : <Play aria-hidden />}</button>
          </div>
        )}
      </div>
    </div>
  );
}
