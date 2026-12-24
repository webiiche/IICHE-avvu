'use client';

import { useMemo } from 'react';
import { computeSmashoffStandings } from '@/lib/smashoff';
import { useSmashoff } from '@/components/smashoff/SmashoffData';

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** Points table, one per group. `limit` shows only the leaders. */
export default function SmashoffTable({ limit }: { limit?: number }) {
  const { bundle } = useSmashoff();
  const groups = useMemo(() => {
    if (!bundle) return [];
    const rows = computeSmashoffStandings(bundle.players, bundle.matches, {
      win: bundle.settings.points_win,
      loss: bundle.settings.points_loss,
    });
    const names = [...new Set(rows.map((r) => r.groupName))].sort();
    return names.map((name) => ({ name, rows: rows.filter((r) => r.groupName === name).slice(0, limit) }));
  }, [bundle, limit]);

  if (groups.length === 0) return <div className="smash-panel smash-empty">No players approved yet.</div>;
  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <div key={g.name} className="smash-panel smash-tablewrap">
          {groups.length > 1 && <h3>{g.name}</h3>}
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th className="is-name">Player</th>
                <th title="Played">P</th>
                <th title="Won">W</th>
                <th title="Lost">L</th>
                <th title="Games won - lost">Games</th>
                <th title="Rally point difference">+/-</th>
                <th>Pts</th>
              </tr>
            </thead>
            <tbody>
              {g.rows.map((r, i) => (
                <tr key={r.playerId}>
                  <td>{i + 1}</td>
                  <td className="is-name">{r.name}</td>
                  <td>{r.played}</td>
                  <td>{r.won}</td>
                  <td>{r.lost}</td>
                  <td>{r.gamesFor}-{r.gamesAgainst}</td>
                  <td>{signed(r.pointsFor - r.pointsAgainst)}</td>
                  <td><strong>{r.points}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
