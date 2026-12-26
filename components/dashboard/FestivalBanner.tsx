import type { Festival, FestivalId } from '@/lib/festivals';

const turns = (count: number) => Array.from({ length: count }, (_, i) => (i * 360) / count);
// Rounded, so the server and the browser write the same numbers.
const at = (radius: number, degrees: number) => {
  const angle = (degrees * Math.PI) / 180;
  return { cx: +(100 + radius * Math.sin(angle)).toFixed(1), cy: +(100 - radius * Math.cos(angle)).toFixed(1) };
};

/** White rice-flour lines around dots. */
function Kolam() {
  return (
    <g fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
      {turns(8).map((turn) => (
        <g key={turn} transform={`rotate(${turn} 100 100)`}>
          <path d="M100 100C74 72 82 40 100 24C118 40 126 72 100 100Z" />
          <path d="M100 24C88 14 92 5 100 5C108 5 112 14 100 24Z" />
          <path d="M100 82C90 70 93 58 100 50C107 58 110 70 100 82Z" stroke="#ffd98a" />
        </g>
      ))}
      <g fill="#fff" stroke="none">
        {turns(8).map((turn) => <circle key={turn} {...at(74, turn + 22.5)} r="3.5" />)}
        {turns(8).map((turn) => <circle key={turn} {...at(90, turn + 22.5)} r="2.5" />)}
        <circle cx="100" cy="100" r="4" />
      </g>
    </g>
  );
}

const FLOWER_RINGS = [
  { radius: 80, count: 24, size: 13, colour: '#f97316' },
  { radius: 63, count: 20, size: 12, colour: '#fde047' },
  { radius: 47, count: 16, size: 11, colour: '#db2777' },
  { radius: 32, count: 12, size: 10, colour: '#fff7ed' },
  { radius: 17, count: 8, size: 8, colour: '#7e22ce' },
];

/** Rings of flowers, turning slowly. */
function Pookalam() {
  return (
    <g className="festival-turn">
      <circle cx="100" cy="100" r="96" fill="#166534" />
      {FLOWER_RINGS.map((ring) => (
        <g key={ring.radius} fill={ring.colour}>
          <circle cx="100" cy="100" r={ring.radius} />
          {turns(ring.count).map((turn) => <circle key={turn} {...at(ring.radius, turn)} r={ring.size} stroke="rgba(0,0,0,.18)" />)}
        </g>
      ))}
      <circle cx="100" cy="100" r="9" fill="#facc15" />
    </g>
  );
}

function Chakra() {
  return (
    <g stroke="#1e3a8a" fill="none">
      <circle cx="100" cy="100" r="92" fill="#fff" stroke="none" />
      <circle cx="100" cy="100" r="78" strokeWidth="7" />
      <g className="festival-turn" strokeWidth="2.5">
        {turns(24).map((turn) => (
          <g key={turn} transform={`rotate(${turn} 100 100)`}>
            <path d="M100 90V25" />
            <circle {...at(73, 7.5)} r="2.5" fill="#1e3a8a" stroke="none" />
          </g>
        ))}
      </g>
      <circle cx="100" cy="100" r="11" fill="#1e3a8a" stroke="none" />
    </g>
  );
}

const POWDER = [
  { x: 62, y: 66, r: 40, colour: '#ec4899' },
  { x: 136, y: 58, r: 42, colour: '#facc15' },
  { x: 142, y: 136, r: 40, colour: '#22c55e' },
  { x: 62, y: 138, r: 42, colour: '#38bdf8' },
  { x: 100, y: 98, r: 28, colour: '#f97316' },
];

function Colours() {
  return (
    <g>
      {POWDER.map(({ x, y, r, colour }) => (
        <g key={colour} fill={colour} className="festival-breathe">
          <circle cx={x} cy={y} r={r} opacity=".35" />
          <circle cx={x} cy={y} r={r * 0.68} opacity=".9" />
          {turns(9).map((turn, i) => {
            const spot = at(r * (0.85 + (i % 3) * 0.17), turn + r);
            return <circle key={turn} cx={spot.cx - 100 + x} cy={spot.cy - 100 + y} r={2.5 + (i % 4) * 1.6} />;
          })}
        </g>
      ))}
    </g>
  );
}

function Lamps() {
  return (
    <g>
      {[{ x: 48, y: 112, s: 0.75 }, { x: 152, y: 112, s: 0.75 }, { x: 100, y: 138, s: 1.15 }].map(({ x, y, s }) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <circle cy="-30" r="42" fill="#fbbf24" opacity=".16" />
          <g className="festival-flame">
            <path d="M0-62C16-40 14-20 0-14C-14-20-16-40 0-62Z" fill="#f59e0b" />
            <path d="M0-44C8-32 7-20 0-16C-7-20-8-32 0-44Z" fill="#fff7cc" />
          </g>
          <path d="M-44-10C-26-2 26-2 44-10C42 18 22 32 0 32C-22 32-42 18-44-10Z" fill="#c2410c" />
          <path d="M-44-10C-26-18 26-18 44-10C26-2-26-2-44-10Z" fill="#7c2d12" />
          {[-24, -8, 8, 24].map((dot) => <circle key={dot} cx={dot} cy="9" r="3" fill="#fde68a" />)}
        </g>
      ))}
    </g>
  );
}

const ART: Record<FestivalId, () => JSX.Element> = {
  pongal: Kolam,
  republic: Chakra,
  independence: Chakra,
  holi: Colours,
  onam: Pookalam,
  diwali: Lamps,
};

/** The festival wish on the dashboard. Hidden by the CSS wherever the festival theme is off, such as in the demo. */
export default function FestivalBanner({ festival }: { festival: Festival }) {
  const Art = ART[festival.id];
  return (
    <section aria-label={festival.wish} className="festival-banner">
      <div className="min-w-0 flex-1">
        <p className="festival-wish">{festival.wish}</p>
        {festival.local && <p lang={festival.local.lang} className="festival-local">{festival.local.text}</p>}
        <p className="festival-line">{festival.line}</p>
      </div>
      <svg viewBox="0 0 200 200" aria-hidden className="festival-art"><Art /></svg>
    </section>
  );
}
