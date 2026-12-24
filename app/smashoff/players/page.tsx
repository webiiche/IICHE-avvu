'use client';

import { useMemo, useState } from 'react';
import { computeSmashoffStandings } from '@/lib/smashoff';
import { useSmashoff } from '@/components/smashoff/SmashoffData';
import SmashoffMatchCard from '@/components/smashoff/SmashoffMatchCard';

export default function SmashoffPlayersPage() {
  const { bundle } = useSmashoff();
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const table = useMemo(
    () => (bundle ? computeSmashoffStandings(bundle.players, bundle.matches, { win: bundle.settings.points_win, loss: bundle.settings.points_loss }) : []),
    [bundle],
  );
  if (!bundle) return null;
  const query = search.trim().toLowerCase();
  const shown = bundle.players.filter((p) => p.name.toLowerCase().includes(query));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl">Players ({bundle.players.length})</h1>
        <p className="mt-1 text-sm">
          Tap a player to see their matches.
          {bundle.pending_count > 0 ? ` ${bundle.pending_count} more waiting for approval.` : ''}
        </p>
      </div>
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search a player" aria-label="Search a player" className="smash-input max-w-sm" />
      {shown.length === 0 && <div className="smash-panel smash-empty">No players found.</div>}
      <div className="grid items-start gap-3 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => {
          const stats = table.find((r) => r.playerId === p.id);
          const open = openId === p.id;
          const matches = bundle.matches.filter((m) => m.player1_id === p.id || m.player2_id === p.id);
          return (
            <div key={p.id} className={open ? 'space-y-2 md:col-span-2 lg:col-span-3' : ''}>
              <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : p.id)} className="smash-panel w-full text-left">
                <h3>{p.name}</h3>
                <p className="mt-1 text-sm">
                  {p.group_name || 'Group A'} · Played {stats?.played ?? 0} · Won {stats?.won ?? 0} · {stats?.points ?? 0} pts
                </p>
              </button>
              {open && (
                matches.length === 0
                  ? <div className="smash-panel smash-empty">No matches yet.</div>
                  : <div className="grid gap-3 md:grid-cols-2">{matches.map((m) => <SmashoffMatchCard key={m.id} match={m} />)}</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
