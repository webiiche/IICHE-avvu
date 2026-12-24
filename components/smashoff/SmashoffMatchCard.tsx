'use client';

import { formatPortalDateTime } from '@/lib/portal-date';
import { formatSmashoffGames, matchWinnerGames, smashoffMinutes, smashoffStageLabel, type SmashoffMatch } from '@/lib/smashoff';
import { useServerNow, useSmashoff } from '@/components/smashoff/SmashoffData';

export function secondsLeft(until: string | null | undefined, now: number): number {
  return until ? Math.max(0, Math.ceil((new Date(until).getTime() - now) / 1000)) : 0;
}

export default function SmashoffMatchCard({ match: m }: { match: SmashoffMatch }) {
  const { bundle } = useSmashoff();
  const live = m.status === 'live';
  const now = useServerNow(live);
  const { games1, games2 } = matchWinnerGames(m.games, bundle?.settings.best_of);
  const minutes = smashoffMinutes(m, now);
  const rest = live ? secondsLeft(m.break_until, now) : 0;
  const isBye = !m.player2_id;

  const row = (side: 1 | 2) => {
    const id = side === 1 ? m.player1_id : m.player2_id;
    const name = (side === 1 ? m.player1_name : m.player2_name) || (isBye && side === 2 ? 'Bye' : 'To be decided');
    const won = !!id && m.winner_id === id;
    return (
      <div className={`smash-side ${won ? 'is-winner' : ''}`}>
        <span className="smash-side-name">
          {name}
          {live && m.server === side && <span className="smash-serving">serving</span>}
        </span>
        {m.games.map((g, i) => (
          <span key={i} className={`smash-game ${g[side - 1] > g[2 - side] ? 'is-won' : ''}`}>{g[side - 1]}</span>
        ))}
        {live && <span className="smash-game is-current">{m.points?.[side - 1] ?? 0}</span>}
      </div>
    );
  };

  return (
    <article className={`smash-panel smash-match ${live ? 'is-live' : ''}`}>
      <p className="smash-match-meta">
        <span>
          {smashoffStageLabel(m)}
          {m.court ? ` · Court ${m.court}` : ''}
          {m.scheduled_at ? ` · ${formatPortalDateTime(m.scheduled_at)}` : ''}
        </span>
        <span className={live ? 'smash-badge is-live' : 'smash-badge'}>
          {isBye ? 'Bye' : live ? 'Live' : m.status === 'completed' ? 'Finished' : 'Upcoming'}
        </span>
      </p>
      {row(1)}
      {row(2)}
      {(live || m.status === 'completed') && !isBye && (
        <p className="smash-match-note">
          Games {games1}-{games2}
          {m.status === 'completed' && m.games.length > 0 ? ` (${formatSmashoffGames(m.games)})` : ''}
          {m.end_reason === 'walkover' ? ' · Walkover' : m.end_reason === 'retired' ? ' · Opponent retired' : ''}
          {minutes !== null && minutes > 0 ? ` · ${minutes} min` : ''}
          {rest > 0 ? ` · ${m.break_kind === 'interval' ? 'Interval' : 'Break between games'} ${rest}s` : ''}
        </p>
      )}
    </article>
  );
}
