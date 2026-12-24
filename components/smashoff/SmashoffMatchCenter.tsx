'use client';

import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { Coins, Play, RotateCcw, Undo2, UserCheck, X } from 'lucide-react';
import { useServerNow, useSmashoff } from '@/components/smashoff/SmashoffData';
import { secondsLeft } from '@/components/smashoff/SmashoffMatchCard';
import {
  changeEndsNow, formatSmashoffGames, isValidSmashoffGame, matchWinnerGames, serviceCourt, smashoffMinutes, smashoffStageLabel, type SmashoffMatch,
} from '@/lib/smashoff';
import { createClient } from '@/lib/supabase/client';

type Side = 1 | 2;

/** One match for the umpire: toss, start, a big +1 for each player, breaks, undo and how it ended. Every point is saved at once. */
export default function SmashoffMatchCenter({ match: m, isManager, onClose }: { match: SmashoffMatch; isManager: boolean; onClose: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const { bundle, refresh, applyMatch } = useSmashoff();
  const [busy, setBusy] = useState(false);
  const live = m.status === 'live';
  const now = useServerNow(live);
  const s = bundle!.settings;
  const [typed, setTyped] = useState<[string, string][]>(() =>
    Array.from({ length: s.best_of }, (_, i) => [String(m.games[i]?.[0] ?? ''), String(m.games[i]?.[1] ?? '')]),
  );
  const [court, setCourt] = useState(m.court || '');
  const [when, setWhen] = useState(() => {
    if (!m.scheduled_at) return '';
    const d = new Date(m.scheduled_at);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });

  const names = { 1: m.player1_name || 'Player 1', 2: m.player2_name || 'Player 2' };
  const { games1, games2 } = matchWinnerGames(m.games, s.best_of);
  const rest = live ? Math.min(secondsLeft(m.break_until, now), m.break_kind === 'interval' ? s.interval_seconds : s.game_break_seconds) : 0;
  const started = m.status !== 'scheduled';
  const canUndo = (m.seq ?? 0) > 0;

  const act = async (action: string, extra: { side?: Side; choice?: string; games?: [number, number][] } = {}) => {
    setBusy(true);
    const { data, error } = await supabase.rpc('smashoff_match_control', {
      p_match_id: m.id,
      p_action: action,
      p_side: extra.side ?? null,
      p_seq: m.seq ?? 0,
      p_choice: extra.choice ?? null,
      p_games: extra.games ?? null,
    });
    if (error) {
      toast.error(error.message);
      await refresh();
    } else {
      applyMatch(data as SmashoffMatch);
    }
    setBusy(false);
    return !error;
  };

  const saveTyped = async () => {
    const games: [number, number][] = [];
    for (const [a, b] of typed) {
      if (!a.trim() && !b.trim()) continue;
      const pair: [number, number] = [Number(a), Number(b)];
      if (!a.trim() || !b.trim() || !isValidSmashoffGame(pair[0], pair[1], s.game_points, s.max_points)) {
        toast.error(`${a || '?'}-${b || '?'} is not a finished badminton game`);
        return;
      }
      games.push(pair);
    }
    if (games.length === 0) {
      toast.error('Enter at least one game score');
      return;
    }
    if (await act('set_games', { games })) toast.success('Scores saved');
  };

  const saveDetails = async () => {
    setBusy(true);
    const { error } = await supabase
      .from('smashoff_matches')
      .update({ court: court.trim() || null, scheduled_at: when ? new Date(when).toISOString() : null })
      .eq('id', m.id);
    if (error) toast.error(error.message);
    else toast.success('Court and time saved');
    await refresh();
    setBusy(false);
  };

  const box = 'bg-white rounded-xl p-4 space-y-3 border border-gray-200';
  const grey = 'px-3 py-2 rounded-lg bg-gray-100 text-gray-800 text-sm font-semibold hover:bg-gray-200 disabled:opacity-50';

  // Drawn on the page body so that the sidebar cannot cover it on phones.
  return createPortal(
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200] flex items-center justify-center p-2 sm:p-4" role="dialog" aria-modal="true" aria-label={`${names[1]} vs ${names[2]}`}>
      <div className="glass-strong rounded-2xl p-4 sm:p-6 max-w-2xl w-full max-h-[96vh] overflow-y-auto space-y-4">
        <div className="flex justify-between items-start gap-3">
          <div>
            <h3 className="text-xl font-bold text-gray-900">{names[1]} vs {names[2]}</h3>
            <p className="text-xs text-gray-500">{smashoffStageLabel(m)}{m.court ? ` · Court ${m.court}` : ''}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-gray-500"><X className="w-6 h-6" /></button>
        </div>

        {/* Scoreboard */}
        <div className="rounded-xl bg-slate-900 p-4 space-y-3 text-white">
          <p className="flex flex-wrap justify-between gap-2 text-sm font-semibold text-emerald-300" role="status">
            <span>
              {m.status === 'completed'
                ? `${m.winner_id === m.player1_id ? names[1] : names[2]} won${m.end_reason === 'walkover' ? ' by walkover' : m.end_reason === 'retired' ? ', opponent retired' : ''}`
                : live ? `Game ${m.games.length + 1} of ${s.best_of}` : 'Not started'}
            </span>
            {smashoffMinutes(m, now) !== null && <span className="text-slate-300">{smashoffMinutes(m, now)} min</span>}
          </p>
          <div className="grid grid-cols-2 gap-3">
            {([1, 2] as Side[]).map((side) => (
              <div key={side} className={`rounded-xl border-2 p-3 text-center ${live && m.server === side ? 'border-amber-300 bg-slate-800' : 'border-slate-700 bg-slate-800/60'}`}>
                <p className="font-bold text-white break-words">{names[side]}</p>
                <p className="my-1 text-6xl font-black tabular-nums text-white">{live ? m.points?.[side - 1] ?? 0 : side === 1 ? games1 : games2}</p>
                <p className="text-xs text-slate-300">
                  {live ? `${side === 1 ? games1 : games2} ${(side === 1 ? games1 : games2) === 1 ? 'game' : 'games'} won` : 'games won'}
                </p>
                {live && (
                  <>
                    <p className="mt-1 min-h-8 text-xs font-bold text-amber-300">{m.server === side ? `Serving from the ${serviceCourt(m)} court` : ''}</p>
                    <button type="button" disabled={busy} onClick={() => void act('point', { side })} className="mt-2 w-full rounded-xl bg-emerald-500 py-4 text-2xl font-black text-slate-950 hover:bg-emerald-400 active:scale-95 disabled:opacity-60" aria-label={`Point for ${names[side]}`}>
                      +1
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
          {m.games.length > 0 && <p className="text-center text-sm text-slate-200">Games: {formatSmashoffGames(m.games)}</p>}
          {changeEndsNow(m, s) && <p className="rounded-lg bg-amber-300 px-3 py-2 text-center text-sm font-bold text-slate-950">Change ends</p>}
          {rest > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white">
              <span>{m.break_kind === 'interval' ? 'Interval' : 'Break before the next game'}: {rest}s</span>
              <button type="button" disabled={busy} onClick={() => void act('end_break')} className="rounded-lg bg-white/20 px-3 py-1">End break</button>
            </div>
          )}
          {canUndo && (
            <button type="button" disabled={busy} onClick={() => void act('undo')} className="w-full rounded-lg bg-slate-700 py-2.5 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 hover:bg-slate-600 disabled:opacity-50">
              <Undo2 className="w-4 h-4" /> {m.status === 'completed' ? 'Undo the last step (match continues)' : 'Undo last point'}
            </button>
          )}
        </div>

        {/* Before the match */}
        {!started && (
          <div className={box}>
            <h4 className="font-bold text-sm text-gray-900 flex items-center gap-1.5"><Coins className="w-4 h-4 text-amber-500" /> Toss &amp; start</h4>
            <div className="flex flex-wrap items-center gap-2">
              {m.players_confirmed_at ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><UserCheck className="w-4 h-4" /> Both players are here</span>
              ) : (
                <button type="button" disabled={busy} onClick={() => void act('confirm_players')} className={grey}>Confirm both players are here</button>
              )}
              {!m.toss_at && <button type="button" disabled={busy} onClick={() => void act('toss')} className="px-3 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-bold hover:bg-amber-400 disabled:opacity-50">Flip Toss</button>}
              {m.toss_at && isManager && <button type="button" disabled={busy} onClick={() => void act('reset_toss')} className={grey}>Reset Toss</button>}
            </div>
            {m.toss_winner && (
              <div className="space-y-2">
                <p className="text-sm text-gray-700"><strong>{names[m.toss_winner]}</strong> won the toss and chooses:</p>
                <div className="flex flex-wrap gap-2">
                  {([['serve', 'Serve first'], ['receive', 'Receive first'], ['side', 'Pick the side']] as const).map(([id, label]) => (
                    <button key={id} type="button" disabled={busy} aria-pressed={m.toss_choice === id} onClick={() => void act('toss_choice', { choice: id })} className={m.toss_choice === id ? 'px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold' : grey}>{label}</button>
                  ))}
                </div>
                {m.toss_choice === 'side' && <p className="text-xs text-gray-600">Then {names[m.toss_winner === 1 ? 2 : 1]} decides who serves first.</p>}
              </div>
            )}
            <p className="text-sm font-semibold text-gray-900">Start the match. Who serves first?</p>
            <div className="grid grid-cols-2 gap-2">
              {([1, 2] as Side[]).map((side) => (
                <button key={side} type="button" disabled={busy} onClick={() => void act('start', { side })} className={`py-2.5 px-2 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 ${!m.server || m.server === side ? 'btn-gradient-green' : 'bg-gray-200 text-gray-800 opacity-60'}`}>
                  <Play className="w-4 h-4 shrink-0" /> {names[side]}{m.server === side ? ' (from the toss)' : ''}
                </button>
              ))}
            </div>
          </div>
        )}

        {m.status !== 'completed' && (
          <div className={box}>
            <h4 className="font-bold text-sm text-gray-900">{live ? 'A player cannot continue (retired)' : 'A player did not come (walkover)'}</h4>
            <div className="grid grid-cols-2 gap-2">
              {([1, 2] as Side[]).map((side) => (
                <button
                  key={side}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const other = names[side === 1 ? 2 : 1];
                    if (confirm(live ? `${names[side]} cannot continue. ${other} wins the match?` : `${names[side]} did not come. ${other} wins by walkover?`)) void act(live ? 'retire' : 'walkover', { side });
                  }}
                  className={grey}
                >
                  {names[side]}
                </button>
              ))}
            </div>
          </div>
        )}

        <details className={box}>
          <summary className="cursor-pointer font-bold text-sm text-gray-900">Type or correct finished games</summary>
          <p className="text-xs text-gray-600">For a match scored on paper. It replaces the whole score.</p>
          {typed.map((pair, i) => (
            <div key={i} className="flex items-center gap-2 text-sm text-gray-700">
              <span className="w-16">Game {i + 1}</span>
              {([0, 1] as const).map((side) => (
                <input
                  key={side}
                  type="number"
                  min={0}
                  max={s.max_points}
                  value={pair[side]}
                  aria-label={`Game ${i + 1}, ${names[side === 0 ? 1 : 2]}`}
                  onChange={(e) => setTyped((rows) => rows.map((r, n) => (n !== i ? r : side === 0 ? [e.target.value, r[1]] : [r[0], e.target.value])))}
                  className="w-20 px-2 py-2 border border-gray-300 rounded-lg bg-white text-center text-gray-900"
                />
              ))}
            </div>
          ))}
          <button type="button" disabled={busy} onClick={() => void saveTyped()} className="btn-gradient-blue px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-50">Save Scores</button>
        </details>

        {isManager && (
          <details className={box}>
            <summary className="cursor-pointer font-bold text-sm text-gray-900">Court, time &amp; reset</summary>
            <div className="grid sm:grid-cols-2 gap-3 text-sm text-gray-700">
              <label>Court<input value={court} onChange={(e) => setCourt(e.target.value)} className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900" /></label>
              <label>Date &amp; time<input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900" /></label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => void saveDetails()} className="btn-gradient-blue px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-50">Save Court &amp; Time</button>
              <button type="button" disabled={busy} onClick={() => { if (confirm('Clear the toss and the whole score of this match?')) void act('reset'); }} className="px-4 py-2 rounded-xl border border-red-200 bg-white text-red-600 text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">
                <RotateCcw className="w-4 h-4" /> Reset Match
              </button>
            </div>
          </details>
        )}
      </div>
    </div>,
    document.body,
  );
}
