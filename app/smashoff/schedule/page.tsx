'use client';

import { useState } from 'react';
import { useSmashoff } from '@/components/smashoff/SmashoffData';
import SmashoffMatchCard from '@/components/smashoff/SmashoffMatchCard';

const STATUSES = [['all', 'All'], ['live', 'Live'], ['scheduled', 'Upcoming'], ['completed', 'Completed']] as const;
const STAGES = [['all', 'All rounds'], ['group', 'Group stage'], ['knockout', 'Knockout']] as const;

export default function SmashoffSchedulePage() {
  const { bundle } = useSmashoff();
  const [status, setStatus] = useState<(typeof STATUSES)[number][0]>('all');
  const [stage, setStage] = useState<(typeof STAGES)[number][0]>('all');
  const [search, setSearch] = useState('');
  if (!bundle) return null;

  const query = search.trim().toLowerCase();
  const shown = bundle.matches.filter(
    (m) =>
      (status === 'all' || m.status === status) &&
      (stage === 'all' || (stage === 'group') === (m.stage === 'group')) &&
      (!query || `${m.player1_name || ''} ${m.player2_name || ''}`.toLowerCase().includes(query)),
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl">Fixtures &amp; results</h1>
        <p className="mt-1 text-sm">Scores update by themselves while a match is being played.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {STATUSES.map(([id, label]) => (
          <button key={id} type="button" className="smash-filter" aria-pressed={status === id} onClick={() => setStatus(id)}>
            {label} ({id === 'all' ? bundle.matches.length : bundle.matches.filter((m) => m.status === id).length})
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {STAGES.map(([id, label]) => (
          <button key={id} type="button" className="smash-filter" aria-pressed={stage === id} onClick={() => setStage(id)}>{label}</button>
        ))}
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search a player" aria-label="Search a player" className="smash-input max-w-xs" />
      </div>
      {shown.length === 0 ? (
        <div className="smash-panel smash-empty">No matches to show.</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">{shown.map((m) => <SmashoffMatchCard key={m.id} match={m} />)}</div>
      )}
    </div>
  );
}
