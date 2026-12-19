'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import toast from 'react-hot-toast';
import { Trophy, Radio, CalendarDays, CheckCircle2 } from 'lucide-react';
import { formatPortalDateTime } from '@/lib/portal-date';
import {
  computeSmashoffStandings,
  formatSmashoffGames,
  matchWinnerGames,
  type SmashoffMatch,
  type SmashoffPlayer,
} from '@/lib/smashoff';

export default function SmashoffPublicPage() {
  const supabase = createClient();
  const [players, setPlayers] = useState<SmashoffPlayer[]>([]);
  const [matches, setMatches] = useState<SmashoffMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [registering, setRegistering] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState(true);

  const load = useCallback(async () => {
    const [{ data: playerRows }, { data: matchRows }, { data: settingsRow }] = await Promise.all([
      supabase
        .from('smashoff_players')
        .select('id, name, status')
        .eq('status', 'approved')
        .order('name'),
      supabase.from('smashoff_matches').select('*').order('round').order('created_at'),
      supabase.from('smashoff_settings').select('registration_open').eq('id', 1).maybeSingle(),
    ]);
    setPlayers((playerRows || []) as SmashoffPlayer[]);
    setMatches(((matchRows || []) as SmashoffMatch[]).map((m) => ({ ...m, games: Array.isArray(m.games) ? m.games : [] })));
    if (settingsRow) setRegistrationOpen(Boolean((settingsRow as { registration_open?: boolean }).registration_open));
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 20000);
    return () => window.clearInterval(id);
  }, [load]);

  const name = useCallback(
    (pid: string | null | undefined) => players.find((p) => p.id === pid)?.name || 'TBD',
    [players],
  );

  const live = matches.filter((m) => m.status === 'live');
  const upcoming = matches.filter((m) => m.status === 'scheduled');
  const results = matches.filter((m) => m.status === 'completed').reverse();
  const standings = useMemo(() => computeSmashoffStandings(players, matches), [players, matches]);
  const allCompleted = matches.length > 0 && matches.every((m) => m.status === 'completed');
  const champion = allCompleted && standings.length > 0 ? standings[0] : null;

  async function register() {
    const playerName = regName.trim();
    if (!playerName) {
      toast.error('Enter your name');
      return;
    }
    setRegistering(true);
    const { error } = await supabase.from('smashoff_players').insert({
      name: playerName,
      phone: regPhone.trim() || null,
      status: 'pending',
    });
    setRegistering(false);
    if (error) {
      toast.error('Could not register - ask the organizers.');
      return;
    }
    setRegistered(true);
    setRegName('');
    setRegPhone('');
  }

  return (
    <div className="min-h-screen bg-mesh">
      <header className="relative overflow-hidden border-b border-white/10">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-600/40 via-violet-600/25 to-teal-500/30" />
        <div className="relative mx-auto max-w-5xl px-4 py-12 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.35em] text-indigo-200">Badminton · Women's Singles</p>
          <h1 className="mt-2 text-5xl sm:text-6xl font-black tracking-tight text-white drop-shadow-lg">
            SMASH <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 via-indigo-300 to-pink-300">OFF</span>
          </h1>
          <p className="mt-3 text-sm text-indigo-100/80">IIChE AVVU Student Chapter · 19 Dec 2026</p>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 space-y-6">
        {loading ? (
          <p className="text-center text-gray-400 py-12">Loading Smash Off…</p>
        ) : (
          <>
            {champion && (
              <section className="rounded-3xl bg-gradient-to-r from-amber-400 to-yellow-500 px-6 py-5 text-white shadow-xl flex items-center gap-4">
                <Trophy className="w-10 h-10" />
                <div>
                  <p className="text-xs uppercase tracking-widest opacity-80">Winner</p>
                  <p className="text-3xl font-extrabold">{champion.name}</p>
                </div>
              </section>
            )}

            <section className="premium-panel rounded-3xl p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900 mb-4">
                <Radio className="w-5 h-5 text-red-500" /> Live now
              </h2>
              {live.length === 0 ? (
                <p className="text-sm text-gray-500">No match in progress right now.</p>
              ) : (
                <div className="space-y-3">
                  {live.map((m) => {
                    const { games1, games2 } = matchWinnerGames(m.games || []);
                    return (
                      <div key={m.id} className="rounded-2xl border border-red-200 bg-red-50/70 p-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-red-600 mb-2">
                          Round {m.round}{m.court ? ` · Court ${m.court}` : ''} · <span className="animate-pulse">● live</span>
                        </p>
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-bold text-gray-900">{name(m.player1_id)}</p>
                          <p className="text-2xl font-black text-gray-900">{games1} - {games2}</p>
                          <p className="font-bold text-gray-900 text-right">{name(m.player2_id)}</p>
                        </div>
                        {m.games.length > 0 && <p className="mt-2 text-xs text-gray-500">Games: {formatSmashoffGames(m.games)}</p>}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="premium-panel rounded-3xl p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900 mb-4">
                <CalendarDays className="w-5 h-5 text-indigo-500" /> Upcoming matches
              </h2>
              {upcoming.length === 0 ? (
                <p className="text-sm text-gray-500">Nothing scheduled yet.</p>
              ) : (
                <div className="space-y-2">
                  {upcoming.map((m) => (
                    <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white/70 px-4 py-3">
                      <p className="font-semibold text-gray-900">
                        {name(m.player1_id)} <span className="text-gray-400 font-normal">vs</span> {name(m.player2_id)}
                      </p>
                      <p className="text-xs text-gray-500">
                        Round {m.round}
                        {m.court ? ` · Court ${m.court}` : ''}
                        {m.scheduled_at ? ` · ${formatPortalDateTime(m.scheduled_at)}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="premium-panel rounded-3xl p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900 mb-4">
                <CheckCircle2 className="w-5 h-5 text-emerald-500" /> Results
              </h2>
              {results.length === 0 ? (
                <p className="text-sm text-gray-500">No completed matches yet.</p>
              ) : (
                <div className="space-y-2">
                  {results.map((m) => (
                    <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white/70 px-4 py-3">
                      <p className="font-semibold text-gray-900">
                        <span className={m.winner_id === m.player1_id ? 'text-emerald-700' : ''}>{name(m.player1_id)}</span>
                        <span className="text-gray-400 font-normal"> vs </span>
                        <span className={m.winner_id === m.player2_id ? 'text-emerald-700' : ''}>{name(m.player2_id)}</span>
                      </p>
                      <p className="text-xs font-semibold text-gray-600">{formatSmashoffGames(m.games)}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="premium-panel rounded-3xl p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900 mb-4">
                <Trophy className="w-5 h-5 text-amber-500" /> Standings
              </h2>
              {standings.length === 0 ? (
                <p className="text-sm text-gray-500">No players yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs uppercase tracking-wide text-gray-400 border-b border-gray-200">
                        <th className="py-2 pr-2">#</th>
                        <th className="py-2 pr-2">Player</th>
                        <th className="py-2 pr-2 text-center">P</th>
                        <th className="py-2 pr-2 text-center">W</th>
                        <th className="py-2 pr-2 text-center">L</th>
                        <th className="py-2 text-center">Pts</th>
                      </tr>
                    </thead>
                    <tbody>
                      {standings.map((s, i) => (
                        <tr key={s.playerId} className="border-b border-gray-100">
                          <td className="py-2 pr-2 text-gray-400">{i + 1}</td>
                          <td className="py-2 pr-2 font-semibold text-gray-900">{s.name}</td>
                          <td className="py-2 pr-2 text-center">{s.played}</td>
                          <td className="py-2 pr-2 text-center text-emerald-700 font-semibold">{s.won}</td>
                          <td className="py-2 pr-2 text-center text-red-600">{s.lost}</td>
                          <td className="py-2 text-center font-bold">{s.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="premium-panel rounded-3xl p-6" id="register">
              <h2 className="text-lg font-bold text-gray-900 mb-1">Register to play</h2>
              <p className="text-xs text-gray-500 mb-4">Women's singles · entries are confirmed by the organizers.</p>
              {!registrationOpen ? (
                <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600">
                  Registration is closed right now.
                </div>
              ) : registered ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  You're in the queue! The organizers will confirm your entry.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <input
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Your name"
                    className="flex-1 min-w-[180px] rounded-xl border border-gray-300 px-4 py-2.5 text-sm"
                  />
                  <input
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="Phone (optional)"
                    className="w-40 rounded-xl border border-gray-300 px-4 py-2.5 text-sm"
                  />
                  <button
                    onClick={() => void register()}
                    disabled={registering}
                    className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                  >
                    {registering ? 'Registering…' : 'Register'}
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
