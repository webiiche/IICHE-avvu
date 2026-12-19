'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import PageHeader from '@/components/PageHeader';
import DashboardAtmosphere from '@/components/react-bits/DashboardAtmosphere';
import toast from 'react-hot-toast';
import { Plus, Trash2, Check, X, Play, Trophy, Users, Calendar, Award } from 'lucide-react';
import { formatPortalDateTime } from '@/lib/portal-date';
import {
  computeSmashoffStandings,
  formatSmashoffGames,
  isValidSmashoffGame,
  matchWinnerGames,
  type SmashoffMatch,
  type SmashoffPlayer,
} from '@/lib/smashoff';

type Tab = 'players' | 'matches' | 'standings';
type ScoreDraft = { a: string; b: string }[];

const emptyDraft: ScoreDraft = [
  { a: '', b: '' },
  { a: '', b: '' },
  { a: '', b: '' },
];

export default function SmashoffPage() {
  const supabase = createClient();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [isManager, setIsManager] = useState(false);
  const [tab, setTab] = useState<Tab>('players');
  const [players, setPlayers] = useState<SmashoffPlayer[]>([]);
  const [matches, setMatches] = useState<SmashoffMatch[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [busy, setBusy] = useState(false);

  const [draftRound, setDraftRound] = useState('1');
  const [draftCourt, setDraftCourt] = useState('');
  const [draftWhen, setDraftWhen] = useState('');
  const [draftP1, setDraftP1] = useState('');
  const [draftP2, setDraftP2] = useState('');
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, ScoreDraft>>({});

  const approvedPlayers = useMemo(
    () => players.filter((p) => p.status === 'approved'),
    [players],
  );
  const pendingPlayers = useMemo(() => players.filter((p) => p.status === 'pending'), [players]);
  const playerName = useCallback(
    (id: string | null | undefined) => players.find((p) => p.id === id)?.name || 'TBD',
    [players],
  );

  const load = useCallback(async () => {
    const [{ data: playerRows }, { data: matchRows }] = await Promise.all([
      supabase.from('smashoff_players').select('*').order('created_at', { ascending: true }),
      supabase.from('smashoff_matches').select('*').order('round').order('created_at'),
    ]);
    setPlayers((playerRows || []) as SmashoffPlayer[]);
    const rows = ((matchRows || []) as SmashoffMatch[]).map((m) => ({
      ...m,
      games: Array.isArray(m.games) ? m.games : [],
    }));
    setMatches(rows);
    setScoreDrafts((prev) => {
      const next: Record<string, ScoreDraft> = { ...prev };
      for (const m of rows) {
        if (!next[m.id]) {
          next[m.id] = [0, 1, 2].map((i) => {
            const g = (m.games || [])[i];
            return g ? { a: String(g[0]), b: String(g[1]) } : { a: '', b: '' };
          });
        }
      }
      return next;
    });
  }, [supabase]);

  useEffect(() => {
    void (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      setCurrentUserId(user.id);
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, is_admin, is_faculty')
        .eq('id', user.id)
        .single();
      let allowed =
        profile?.role === 'super_admin' ||
        profile?.role === 'secretary' ||
        !!profile?.is_admin ||
        !!profile?.is_faculty;
      if (!allowed) {
        const { data: memberships } = await supabase
          .from('committee_members')
          .select('position, committees(name)')
          .eq('user_id', user.id);
        allowed = (memberships || []).some((m: any) => {
          const c = Array.isArray(m.committees) ? m.committees[0] : m.committees;
          return (
            String(c?.name || '').toLowerCase().includes('social') &&
            (m.position === 'head' || m.position === 'co_head')
          );
        });
      }
      setIsManager(Boolean(allowed));
      setLoading(false);
      if (!allowed) {
        toast.error('Access denied - Smash Off managers only');
        router.replace('/dashboard');
        return;
      }
      await load();
    })();
  }, [load, router, supabase]);

  async function addPlayer() {
    const name = newName.trim();
    if (!name) {
      toast.error('Enter a name');
      return;
    }
    setBusy(true);
    const { error } = await supabase.from('smashoff_players').insert({
      name,
      phone: newPhone.trim() || null,
      status: 'approved',
      created_by: currentUserId,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setNewName('');
    setNewPhone('');
    toast.success('Player added');
    await load();
  }

  async function setPlayerStatus(p: SmashoffPlayer, status: SmashoffPlayer['status']) {
    const { error } = await supabase.from('smashoff_players').update({ status }).eq('id', p.id);
    if (error) toast.error(error.message);
    else await load();
  }

  async function removePlayer(p: SmashoffPlayer) {
    if (!confirm(`Remove ${p.name}? Their matches will be removed too.`)) return;
    const { error } = await supabase.from('smashoff_players').delete().eq('id', p.id);
    if (error) toast.error(error.message);
    else await load();
  }

  async function createMatch() {
    if (!draftP1 || !draftP2 || draftP1 === draftP2) {
      toast.error('Pick two different players');
      return;
    }
    setBusy(true);
    const { error } = await supabase.from('smashoff_matches').insert({
      round: Math.max(1, Number(draftRound) || 1),
      court: draftCourt.trim() || null,
      scheduled_at: draftWhen ? new Date(draftWhen).toISOString() : null,
      player1_id: draftP1,
      player2_id: draftP2,
      created_by: currentUserId,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDraftP1('');
    setDraftP2('');
    toast.success('Match created');
    await load();
  }

  function parseDraft(m: SmashoffMatch): [number, number][] | null {
    const draft = scoreDrafts[m.id] || emptyDraft;
    const games: [number, number][] = [];
    for (const g of draft) {
      const aText = g.a.trim();
      const bText = g.b.trim();
      if (!aText && !bText) continue;
      const a = Number(aText);
      const b = Number(bText);
      if (!isValidSmashoffGame(a, b)) {
        toast.error(`Invalid game score ${aText}-${bText}: play to 21, win by 2, max 30`);
        return null;
      }
      games.push([a, b]);
    }
    if (games.length === 0) {
      toast.error('Enter at least one game score');
      return null;
    }
    return games;
  }

  async function saveMatch(m: SmashoffMatch, complete: boolean) {
    const games = parseDraft(m);
    if (!games) return;
    const { winner } = matchWinnerGames(games);
    if (complete && !winner) {
      toast.error('No winner yet - a player must win 2 games');
      return;
    }
    const winnerId =
      winner === 1 ? m.player1_id : winner === 2 ? m.player2_id : null;
    const { error } = await supabase
      .from('smashoff_matches')
      .update({
        games,
        winner_id: complete ? winnerId : null,
        status: complete ? 'completed' : m.status === 'scheduled' ? 'live' : m.status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', m.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(complete ? 'Match completed' : 'Score saved');
    await load();
  }

  async function setMatchStatus(m: SmashoffMatch, status: SmashoffMatch['status']) {
    const { error } = await supabase
      .from('smashoff_matches')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', m.id);
    if (error) toast.error(error.message);
    else await load();
  }

  async function deleteMatch(m: SmashoffMatch) {
    if (!confirm('Delete this match?')) return;
    const { error } = await supabase.from('smashoff_matches').delete().eq('id', m.id);
    if (error) toast.error(error.message);
    else await load();
  }

  const standings = useMemo(() => computeSmashoffStandings(players, matches), [players, matches]);
  const allCompleted = matches.length > 0 && matches.every((m) => m.status === 'completed');
  const champion = allCompleted && standings.length > 0 ? standings[0] : null;

  if (loading || !isManager) {
    return (
      <div className="min-h-screen bg-mesh flex items-center justify-center">
        <p className="text-gray-500">Loading Smash Off…</p>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: typeof Users }[] = [
    { id: 'players', label: `Players (${approvedPlayers.length}${pendingPlayers.length ? ` · ${pendingPlayers.length} pending` : ''})`, icon: Users },
    { id: 'matches', label: `Matches (${matches.length})`, icon: Calendar },
    { id: 'standings', label: 'Standings & Winner', icon: Award },
  ];

  return (
    <div className="min-h-screen bg-mesh relative overflow-hidden">
      <DashboardAtmosphere />
      <PageHeader title="Smash Off" gradientTitle />
      <div className="max-w-6xl mx-auto px-4 py-8 relative z-10 space-y-6">
        <div className="premium-card rounded-2xl p-1.5 flex gap-1.5 overflow-x-auto">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap flex items-center gap-1.5 ${tab === id ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:bg-white/70'}`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>

        {tab === 'players' && (
          <>
            <div className="premium-panel rounded-2xl p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-3">Add player</h3>
              <div className="flex flex-wrap gap-2">
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Player name"
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm flex-1 min-w-[180px]"
                />
                <input
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-40"
                />
                <button
                  onClick={() => void addPlayer()}
                  disabled={busy}
                  className="btn-gradient-purple px-4 py-2 rounded-xl text-sm font-semibold text-white flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" /> Add
                </button>
              </div>
            </div>

            {pendingPlayers.length > 0 && (
              <div className="premium-panel rounded-2xl p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-3">Registration requests</h3>
                <div className="space-y-2">
                  {pendingPlayers.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5">
                      <div>
                        <p className="font-semibold text-gray-900">{p.name}</p>
                        {p.phone && <p className="text-xs text-gray-500">{p.phone}</p>}
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => void setPlayerStatus(p, 'approved')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button onClick={() => void setPlayerStatus(p, 'rejected')} className="rounded-lg bg-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-300 flex items-center gap-1">
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="premium-panel rounded-2xl p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-3">Approved players ({approvedPlayers.length})</h3>
              {approvedPlayers.length === 0 ? (
                <p className="text-sm text-gray-500">No approved players yet.</p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2">
                  {approvedPlayers.map((p) => (
                    <div key={p.id} className="flex items-center justify-between rounded-xl border border-gray-200 bg-white/70 px-4 py-2.5">
                      <div>
                        <p className="font-semibold text-gray-900">{p.name}</p>
                        {p.phone && <p className="text-xs text-gray-500">{p.phone}</p>}
                      </div>
                      <button onClick={() => void removePlayer(p)} className="text-gray-400 hover:text-red-500" title="Remove">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'matches' && (
          <>
            <div className="premium-panel rounded-2xl p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-3">Create match</h3>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
                <input
                  value={draftRound}
                  onChange={(e) => setDraftRound(e.target.value)}
                  type="number"
                  min={1}
                  placeholder="Round"
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
                <input
                  value={draftCourt}
                  onChange={(e) => setDraftCourt(e.target.value)}
                  placeholder="Court"
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
                <input
                  value={draftWhen}
                  onChange={(e) => setDraftWhen(e.target.value)}
                  type="datetime-local"
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
                <select value={draftP1} onChange={(e) => setDraftP1(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm">
                  <option value="">Player 1</option>
                  {approvedPlayers.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <select value={draftP2} onChange={(e) => setDraftP2(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm">
                  <option value="">Player 2</option>
                  {approvedPlayers.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <button onClick={() => void createMatch()} disabled={busy} className="btn-gradient-purple px-4 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-50">
                  Create
                </button>
              </div>
            </div>

            {matches.length === 0 ? (
              <p className="text-sm text-gray-500">No matches yet.</p>
            ) : (
              <div className="space-y-3">
                {matches.map((m) => {
                  const draft = scoreDrafts[m.id] || emptyDraft;
                  const { games1, games2, winner } = matchWinnerGames(m.games || []);
                  return (
                    <div key={m.id} className="premium-panel rounded-2xl p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                          Round {m.round}
                          {m.court ? ` · Court ${m.court}` : ''}
                          {m.scheduled_at ? ` · ${formatPortalDateTime(m.scheduled_at)}` : ''}
                        </p>
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${m.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : m.status === 'live' ? 'bg-red-100 text-red-700 animate-pulse' : 'bg-gray-100 text-gray-600'}`}>
                          {m.status === 'live' ? 'LIVE' : m.status.toUpperCase()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <p className={`font-bold text-lg ${m.winner_id === m.player1_id ? 'text-emerald-700' : 'text-gray-900'}`}>{playerName(m.player1_id)}</p>
                        <p className="text-sm font-bold text-gray-500">{games1} - {games2}</p>
                        <p className={`font-bold text-lg text-right ${m.winner_id === m.player2_id ? 'text-emerald-700' : 'text-gray-900'}`}>{playerName(m.player2_id)}</p>
                      </div>
                      {m.games.length > 0 && <p className="text-xs text-gray-500 mb-3">Games: {formatSmashoffGames(m.games)}</p>}
                      <div className="flex flex-wrap items-center gap-2">
                        {[0, 1, 2].map((i) => (
                          <div key={i} className="flex items-center gap-1">
                            <span className="text-xs text-gray-400 w-8">G{i + 1}</span>
                            <input
                              value={draft[i]?.a ?? ''}
                              onChange={(e) => setScoreDrafts((prev) => ({ ...prev, [m.id]: draft.map((g, gi) => (gi === i ? { ...g, a: e.target.value } : g)) }))}
                              className="w-14 border border-gray-300 rounded-lg px-2 py-1 text-sm text-center"
                              placeholder="21"
                              inputMode="numeric"
                            />
                            <span className="text-gray-400">-</span>
                            <input
                              value={draft[i]?.b ?? ''}
                              onChange={(e) => setScoreDrafts((prev) => ({ ...prev, [m.id]: draft.map((g, gi) => (gi === i ? { ...g, b: e.target.value } : g)) }))}
                              className="w-14 border border-gray-300 rounded-lg px-2 py-1 text-sm text-center"
                              placeholder="15"
                              inputMode="numeric"
                            />
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2 mt-3">
                        <button onClick={() => void saveMatch(m, false)} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700">
                          Save score
                        </button>
                        <button onClick={() => void saveMatch(m, true)} disabled={!winner} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Complete match
                        </button>
                        {m.status === 'scheduled' && (
                          <button onClick={() => void setMatchStatus(m, 'live')} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 flex items-center gap-1">
                            <Play className="w-3.5 h-3.5" /> Start
                          </button>
                        )}
                        <button onClick={() => void deleteMatch(m)} className="ml-auto text-gray-400 hover:text-red-500">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === 'standings' && (
          <div className="premium-panel rounded-2xl p-6">
            {champion && (
              <div className="mb-5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 px-5 py-4 text-white shadow-lg flex items-center gap-3">
                <Trophy className="w-8 h-8" />
                <div>
                  <p className="text-xs uppercase tracking-widest opacity-80">Smash Off winner</p>
                  <p className="text-2xl font-extrabold">{champion.name}</p>
                </div>
              </div>
            )}
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-gray-400 border-b border-gray-200">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Player</th>
                  <th className="py-2 pr-2 text-center">P</th>
                  <th className="py-2 pr-2 text-center">W</th>
                  <th className="py-2 pr-2 text-center">L</th>
                  <th className="py-2 pr-2 text-center">Games</th>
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
                    <td className="py-2 pr-2 text-center text-gray-600">{s.gamesFor}-{s.gamesAgainst}</td>
                    <td className="py-2 text-center font-bold">{s.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {standings.length === 0 && <p className="text-sm text-gray-500 mt-3">No approved players yet.</p>}
            <p className="mt-3 text-xs text-gray-400">2 points per match win. Tiebreak: game difference, then games won.</p>
          </div>
        )}
      </div>
    </div>
  );
}
