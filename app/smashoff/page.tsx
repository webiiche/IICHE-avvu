'use client';

import SmashLink from '@/components/smashoff/SmashLink';
import { ArrowRight, CalendarDays, ClipboardList, MapPin, Star, Trophy, Users } from 'lucide-react';
import { formatPortalDateTime } from '@/lib/portal-date';
import { SMASHOFF_CATEGORY, SMASHOFF_HOSTS, smashoffFormat } from '@/lib/smashoff';
import { useSmashoff } from '@/components/smashoff/SmashoffData';
import SmashoffMatchCard from '@/components/smashoff/SmashoffMatchCard';
import SmashoffTable from '@/components/smashoff/SmashoffTable';

export default function SmashoffHomePage() {
  const { bundle } = useSmashoff();
  if (!bundle) return null;
  const { settings: s, players, matches, form } = bundle;
  const name = (id: string | null) => players.find((p) => p.id === id)?.name;
  const live = matches.filter((m) => m.status === 'live');
  const upcoming = matches.filter((m) => m.status === 'scheduled').slice(0, 4);
  const results = matches
    .filter((m) => m.status === 'completed' && m.player2_id)
    .sort((a, b) => String(b.finished_at || '').localeCompare(String(a.finished_at || '')))
    .slice(0, 4);
  const winner = name(s.winner_player_id);
  const runnerUp = name(s.runner_up_player_id);
  const secondRunnerUp = name(s.second_runner_up_player_id ?? null);
  const topper = name(s.topper_player_id);
  const canRegister = s.registration_open && (!form || form.is_active);

  return (
    <div className="space-y-8">
      {winner && (
        <div className="smash-banner">
          <Trophy aria-hidden />
          <div>
            <p>{s.tournament_name} champion</p>
            <strong>{winner}</strong>
            {(runnerUp || secondRunnerUp || s.winner_note) && <p>{[runnerUp && `Runner-up: ${runnerUp}`, secondRunnerUp && `Second runner-up: ${secondRunnerUp}`, s.winner_note].filter(Boolean).join(' · ')}</p>}
          </div>
        </div>
      )}
      {topper && (
        <div className="smash-banner">
          <Star aria-hidden />
          <div>
            <p>Table topper of the day</p>
            <strong>{topper}</strong>
            {s.topper_note && <p>{s.topper_note}</p>}
          </div>
        </div>
      )}

      <section className="smash-hero">
        <svg className="smash-court" viewBox="0 0 440 240" fill="none" stroke="#dff1ff" strokeWidth="4" preserveAspectRatio="none" aria-hidden>
          <rect x="4" y="4" width="432" height="232" />
          <path d="M4 22H436M4 218H436M28 4V236M412 4V236M154 4V236M286 4V236M4 120H154M286 120H436" />
          <path d="M220 0V240" strokeDasharray="7 5" />
        </svg>
        <div className="flex flex-wrap gap-2">
          {s.is_active && <span className="smash-chip is-live">● Tournament live</span>}
          <span className="smash-chip">{SMASHOFF_CATEGORY}</span>
          <span className="smash-chip">
            {smashoffFormat(s)}
          </span>
          <span className="smash-chip">Win {s.points_win} · Loss {s.points_loss} pts</span>
        </div>
        <p className="smash-kicker mt-6">{SMASHOFF_HOSTS} presents</p>
        <h1 className="mt-1">{s.tournament_name}</h1>
        {s.description && <p className="smash-lead mt-3">{s.description}</p>}
        <p className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {s.venue && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden /> {s.venue}</span>}
          {s.start_date && <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" aria-hidden /> {formatPortalDateTime(s.start_date)}{s.end_date ? ` to ${formatPortalDateTime(s.end_date)}` : ''}</span>}
          <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" aria-hidden /> {players.length} {players.length === 1 ? 'player' : 'players'}</span>
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {canRegister && (
            <SmashLink href="/smashoff/register" className="smash-btn">
              <ClipboardList className="h-4 w-4" aria-hidden /> Register{form && form.fee_paise > 0 ? ` · ₹${form.fee_paise / 100}` : ''}
            </SmashLink>
          )}
          <SmashLink href="/smashoff/schedule" className="smash-btn is-ghost">
            Fixtures &amp; scores <ArrowRight className="h-4 w-4" aria-hidden />
          </SmashLink>
        </div>
      </section>

      {live.length > 0 && (
        <section className="space-y-3">
          <h2>On court now</h2>
          <div className="grid gap-3 md:grid-cols-2">{live.map((m) => <SmashoffMatchCard key={m.id} match={m} />)}</div>
        </section>
      )}

      <div className="grid gap-8 lg:grid-cols-2 [&>*]:min-w-0">
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2>Upcoming matches</h2>
            <SmashLink href="/smashoff/schedule" className="smash-link">All fixtures →</SmashLink>
          </div>
          {upcoming.length === 0 && <div className="smash-panel smash-empty">No upcoming matches scheduled yet.</div>}
          {upcoming.map((m) => <SmashoffMatchCard key={m.id} match={m} />)}
          {results.length > 0 && <h2 className="pt-3">Latest results</h2>}
          {results.map((m) => <SmashoffMatchCard key={m.id} match={m} />)}
        </section>
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2>Points table</h2>
            <SmashLink href="/smashoff/standings" className="smash-link">Full table →</SmashLink>
          </div>
          <SmashoffTable limit={5} />
        </section>
      </div>
    </div>
  );
}
