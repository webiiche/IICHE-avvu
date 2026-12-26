'use client';

import { useState } from 'react';
import Portrait from '@/components/landing/Portrait';
import type { LandingWing } from '@/lib/landing';
import { wingSymbol } from '@/lib/wing-elements';

const COLOURS = ['#f0668a', '#4fb9c2', '#c3de57', '#f7a3b8', '#8fd8de', '#e2ee9a', '#e8839f', '#7cc7b0'];

/** The wings as a periodic table. A tile shows who is in that wing. */
export default function Wings({ wings }: { wings: LandingWing[] }) {
  const [open, setOpen] = useState(wings[0]?.id);
  const wing = wings.find((item) => item.id === open);
  const colour = (i: number) => COLOURS[i % COLOURS.length];

  return (
    <>
      <div className="lp-table">
        {wings.map((item, i) => (
          <button key={item.id} type="button" aria-pressed={item.id === open} aria-controls="wing-members" onClick={() => setOpen(item.id)} className="lp-element" style={{ background: colour(i) }}>
            <span className="lp-element-number">{i + 1}</span>
            <span className="lp-element-symbol" aria-hidden>{wingSymbol(item.name)}</span>
            <span className="lp-element-name">{item.name.replace(/ Wing$/, '')}</span>
          </button>
        ))}
      </div>
      {wing && (
        <div id="wing-members" className="lp-wing" style={{ borderColor: colour(wings.indexOf(wing)) }} aria-live="polite">
          <h4>{wing.name}</h4>
          {wing.about && <p>{wing.about}</p>}
          <ul>
            {wing.members.map((member) => (
              <li key={member.id}>
                <span className="lp-face"><Portrait key={member.id} name={member.name} photos={member.photos} sizes="64px" /></span>
                <span className="min-w-0"><strong>{member.name}</strong>{member.role}</span>
              </li>
            ))}
          </ul>
          {!wing.members.length && <p>Members will be added soon.</p>}
        </div>
      )}
    </>
  );
}
