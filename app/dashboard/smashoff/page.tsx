'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import PageHeader from '@/components/PageHeader';
import DashboardAtmosphere from '@/components/react-bits/DashboardAtmosphere';
import toast from 'react-hot-toast';
import { Plus, Trash2, Check, X, Play, Trophy, Users, Calendar, Award, Settings, Copy, Shuffle, Undo2, Save } from 'lucide-react';
import { formatPortalDateTime } from '@/lib/portal-date';
import {
  computeSmashoffStandings,
  formatSmashoffGames,
  isValidSmashoffGame,
  matchWinnerGames,
  type SmashoffMatch,
  type SmashoffPlayer,
} from '@/lib/smashoff';

type Tab = 'players' | 'matches' | 'standings' | 'setup';
type ScoreDraft = { a: string; b: string }[];

const emptyDraft: ScoreDraft = [
  { a: '', b: '' },
  { a: '', b: '' },
  { a: '', b: '' },
];

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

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

  const [umpireMatch, setUmpireMatch] = useState<SmashoffMatch | null>(null);
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [publicQr, setPublicQr] = useState<string | null>(null);

  const approvedPlayers = useMemo(() => players.filter((p) => p.status === 'approved'), [players]);
  const pendingPlayers = useMemo(() => players.filter((p) => p.status === 'pending'), [players]);
  const playerName = useCallback(
    (id: string | null | undefined) => players.find((p) => p.id === id)?.name || 'TBD',
    [players],
  );

  const load = useCallback(async () => {
    const [{ data: playerRows }, { data: matchRows }, { data: settingsRow }] = await Promise.all([
      supabase.from('smashoff_players').select('*').order('created_at', { ascending: true }),
      supabase.from('smashoff_matches').select('*').order('round').order('created_at'),
      supabase.from('smashoff_settings').select('registration_open').eq('id', 1).maybeSingle(),
    ]);
    setPlayers((playerRows || []) as SmashoffPlayer[]);
    const rows = ((matchRows || []) as SmashoffMatch[]).map((m) => ({
      ...m,
      games: Array.isArray(m.games) ? m.games : [],
    }));
    setMatches(rows);
    if (settingsRow) setRegistrationOpen(Boolean((settingsRow as { registration_open?: boolean }).registration_open));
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

  async function clearMatches() {
    if (!confirm('Delete ALL matches and restart the tournament?')) return;
    const { error } = await supabase.from('smashoff_matches').delete().not('id', 'is', null);
    if (error) toast.error(error.message);
    else await load();
  }

  async function insertRound(round: number, entrants: SmashoffPlayer[]) {
    if (entrants.length < 2) {
      toast.error('Need at least 2 players for a round');
      return;
    }
    const shuffled = shuffle(entrants);
    const rows: Record<string, unknown>[] = [];
    for (let i = 0; i + 1 < shuffled.length; i += 2) {
      rows.push({
        round,
        player1_id: shuffled[i].id,
        player2_id: shuffled[i + 1].id,
        created_by: currentUserId,
      });
    }
    if (shuffled.length % 2 === 1) {
      // Odd player out gets a bye and advances automatically.
      rows.push({
        round,
        player1_id: shuffled[shuffled.length - 1].id,
        player2_id: null,
        status: 'completed',
        winner_id: shuffled[shuffled.length - 1].id,
        games: [],
        created_by: currentUserId,
      });
    }
    const { error } = await supabase.from('smashoff_matches').insert(rows);
    if (error) toast.error(error.message);
    else {
      toast.success(`Round ${round} drawn (${rows.length} matches)`);
      await load();
    }
  }

  async function autoDrawRound1() {
    if (matches.length > 0 && !confirm('This clears the existing matches and redraws. Continue?')) return;
    if (matches.length > 0) {
      const { error } = await supabase.from('smashoff_matches').delete().not('id', 'is', null);
      if (error) {
        toast.error(error.message);
        return;
      }
    }
    await insertRound(1, approvedPlayers);
  }

  async function generateNextRound() {
    if (matches.length === 0) {
      toast.error('Draw round 1 first');
      return;
    }
    const maxRound = Math.max(...matches.map((m) => m.round));
    const roundMatches = matches.filter((m) => m.round === maxRound);
    if (!roundMatches.every((m) => m.status === 'completed' && m.winner_id)) {
      toast.error(`Finish all round ${maxRound} matches first`);
      return;
    }
    const winners = roundMatches
      .map((m) => m.winner_id)
      .filter((id): id is string => !!id)
      .map((id) => approvedPlayers.find((p) => p.id === id))
      .filter((p): p is SmashoffPlayer => !!p);
    if (winners.length <= 1) {
      toast.error(winners.length === 1 ? `Tournament finished - ${winners[0]?.name} is the champion` : 'No winners found');
      return;
    }
    await insertRound(maxRound + 1, winners);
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
    const winnerId = winner === 1 ? m.player1_id : winner === 2 ? m.player2_id : null;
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

  async function toggleRegistration() {
    const next = !registrationOpen;
    const { error } = await supabase
      .from('smashoff_settings')
      .update({ registration_open: next, updated_at: new Date().toISOString() })
      .eq('id', 1);
    if (error) {
      toast.error(error.message);
      return;
    }
    setRegistrationOpen(next);
    toast.success(next ? 'Registration opened' : 'Registration closed');
  }

  function copyPublicLink() {
    navigator.clipboard.writeText(`${window.location.origin}/smashoff`);
    toast.success('Public link copied');
  }

  async function showPublicQr() {
    try {
      const QRCode = (await import('qrcode')).default;
      setPublicQr(await QRCode.toDataURL(`${window.location.origin}/smashoff`, { width: 320, margin: 1 }));
    } catch {
      toast.error('Could not generate QR');
    }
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
    { id: 'setup', label: 'Setup & Link', icon: Settings },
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
              <h3 className="text-lg font-bold text-gray-900 mb-3">Draw</h3>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => void autoDrawRound1()} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 flex items-center gap-1.5">
                  <Shuffle className="w-4 h-4" /> Auto draw round 1
                </button>
                <button onClick={() => void generateNextRound()} className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 flex items-center gap-1.5">
                  <Play className="w-4 h-4" /> Generate next round
                </button>
                <button onClick={() => void clearMatches()} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50">
                  Reset all matches
                </button>
              </div>
              <p className="mt-2 text-xs text-gray-400">Round 1 shuffles all approved players. Next round pairs the winners once every match of the current round is completed. Odd player counts get a bye.</p>
            </div>

            <div className="premium-panel rounded-2xl p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-3">Create match manually</h3>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
                <input value={draftRound} onChange={(e) => setDraftRound(e.target.value)} type="number" min={1} placeholder="Round" className="border border-gray-300 rounded-lg px-3 py-2 text-sm" />
                <input value={draftCourt} onChange={(e) => setDraftCourt(e.target.value)} placeholder="Court" className="border border-gray-300 rounded-lg px-3 py-2 text-sm" />
                <input value={draftWhen} onChange={(e) => setDraftWhen(e.target.value)} type="datetime-local" className="border border-gray-300 rounded-lg px-3 py-2 text-sm" />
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
                  const isBye = !m.player2_id;
                  return (
                    <div key={m.id} className="premium-panel rounded-2xl p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                          Round {m.round}
                          {m.court ? ` · Court ${m.court}` : ''}
                          {m.scheduled_at ? ` · ${formatPortalDateTime(m.scheduled_at)}` : ''}
                        </p>
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${m.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : m.status === 'live' ? 'bg-red-100 text-red-700 animate-pulse' : 'bg-gray-100 text-gray-600'}`}>
                          {isBye ? 'BYE' : m.status === 'live' ? 'LIVE' : m.status.toUpperCase()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <p className={`font-bold text-lg ${m.winner_id === m.player1_id ? 'text-emerald-700' : 'text-gray-900'}`}>{playerName(m.player1_id)}</p>
                        <p className="text-sm font-bold text-gray-500">{games1} - {games2}</p>
                        <p className={`font-bold text-lg text-right ${m.winner_id === m.player2_id ? 'text-emerald-700' : 'text-gray-900'}`}>{playerName(m.player2_id)}</p>
                      </div>
                      {m.games.length > 0 && <p className="text-xs text-gray-500 mb-3">Games: {formatSmashoffGames(m.games)}</p>}
                      {!isBye && (
                        <>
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
                            <button onClick={() => setUmpireMatch(m)} className="rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-700 flex items-center gap-1">
                              <Award className="w-3.5 h-3.5" /> Umpire scoring
                            </button>
                            <button onClick={() => void saveMatch(m, false)} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700">
                              Save score
                            </button>
                            <button onClick={() => void saveMatch(m, true)} disabled={!winner} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> Complete
                            </button>
                            {m.status === 'scheduled' && (
                              <button onClick={() => void setMatchStatus(m, 'live')} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 flex items-center gap-1">
                                <Play className="w-3.5 h-3.5" /> Start
                              </button>
                            )}
                          </div>
                        </>
                      )}
                      <button onClick={() => void deleteMatch(m)} className="mt-3 text-gray-400 hover:text-red-500" title="Delete match">
                        <Trash2 className="w-4 h-4" />
                      </button>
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

        {tab === 'setup' && (
          <div className="premium-panel rounded-2xl p-6 space-y-5">
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">Public page</h3>
              <p className="text-sm text-gray-500 mb-2">Share this with players and spectators: live scores, results, standings and registration.</p>
              <div className="flex flex-wrap gap-2">
                <code className="rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-700">{typeof window !== 'undefined' ? `${window.location.origin}/smashoff` : '/smashoff'}</code>
                <button onClick={copyPublicLink} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 flex items-center gap-1">
                  <Copy className="w-3.5 h-3.5" /> Copy link
                </button>
                <button onClick={() => void showPublicQr()} className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-700">
                  Show QR
                </button>
              </div>
              {publicQr && (
                <div className="mt-3 text-center">
                  <img src={publicQr} alt="Smash Off public QR" className="mx-auto w-56 h-56 rounded-xl border border-gray-200 bg-white p-2" />
                  <a href={publicQr} download="smashoff-qr.png" className="mt-2 inline-block text-xs font-semibold text-indigo-600 hover:text-indigo-800">
                    Download QR
                  </a>
                </div>
              )}
            </div>
            <div className="border-t border-gray-200 pt-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-gray-900">Registration</p>
                <p className="text-xs text-gray-500">When closed, the public registration form is hidden.</p>
              </div>
              <button
                onClick={() => void toggleRegistration()}
                className={`rounded-xl px-4 py-2 text-sm font-semibold text-white ${registrationOpen ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-gray-400 hover:bg-gray-500'}`}
              >
                {registrationOpen ? 'Open - click to close' : 'Closed - click to open'}
              </button>
            </div>
          </div>
        )}
      </div>

      {umpireMatch && (
        <UmpirePanel
          match={umpireMatch}
          playerName={playerName}
          onClose={() => setUmpireMatch(null)}
          onSaved={async () => {
            setUmpireMatch(null);
            await load();
          }}
        />
      )}
    </div>
  );
}

type UmpireState = {
  points: [number, number];
  games: [number, number][];
  gamesWon: [number, number];
  serve: 1 | 2;
  finished: boolean;
};

function initialState(match: SmashoffMatch): UmpireState {
  const games = (match.games || []) as [number, number][];
  const { games1, games2 } = matchWinnerGames(games);
  return { points: [0, 0], games, gamesWon: [games1, games2], serve: 1, finished: games1 >= 2 || games2 >= 2 };
}

function UmpirePanel({
  match,
  playerName,
  onClose,
  onSaved,
}: {
  match: SmashoffMatch;
  playerName: (id: string | null | undefined) => string;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const supabase = createClient();
  const [state, setState] = useState<UmpireState>(() => initialState(match));
  const [history, setHistory] = useState<UmpireState[]>([]);
  const [saving, setSaving] = useState(false);

  const p1 = playerName(match.player1_id);
  const p2 = playerName(match.player2_id);

  function addPoint(side: 1 | 2) {
    setHistory((h) => [...h, state]);
    setState((prev) => {
      const next: UmpireState = {
        points: [...prev.points] as [number, number],
        games: [...prev.games],
        gamesWon: [...prev.gamesWon] as [number, number],
        serve: side,
        finished: prev.finished,
      };
      next.points[side - 1] += 1;
      if (isValidSmashoffGame(next.points[0], next.points[1])) {
        const [a, b] = next.points;
        const winner: 1 | 2 = a > b ? 1 : 2;
        next.games.push([a, b]);
        next.gamesWon[winner - 1] += 1;
        next.points = [0, 0];
        next.serve = winner;
        if (next.gamesWon[winner - 1] >= 2) next.finished = true;
      }
      return next;
    });
  }

  function undo() {
    setHistory((h) => {
      if (h.length === 0) return h;
      setState(h[h.length - 1]);
      return h.slice(0, -1);
    });
  }

  async function saveResult() {
    if (!state.finished) {
      toast.error('Match is not finished yet');
      return;
    }
    const winner: 1 | 2 = state.gamesWon[0] >= 2 ? 1 : 2;
    setSaving(true);
    const { error } = await supabase
      .from('smashoff_matches')
      .update({
        games: state.games,
        winner_id: winner === 1 ? match.player1_id : match.player2_id,
        status: 'completed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', match.id);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Match completed - ${winner === 1 ? p1 : p2} wins`);
    await onSaved();
  }

  const serveName = state.serve === 1 ? p1 : p2;

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-gray-900">Umpire scoring · Round {match.round}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="mb-3 text-center text-xs font-semibold uppercase tracking-widest text-indigo-500">🏸 serving: {serveName}</p>
        <div className="grid grid-cols-2 gap-3">
          {[1, 2].map((side) => (
            <div key={side} className={`rounded-2xl border-2 p-4 text-center ${state.serve === side ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 bg-gray-50'}`}>
              <p className="truncate text-sm font-bold text-gray-900">{side === 1 ? p1 : p2}</p>
              <p className="my-2 text-6xl font-black tabular-nums text-gray-900">{state.points[side - 1]}</p>
              <p className="mb-3 text-xs font-semibold text-gray-500">{state.gamesWon[side - 1]} games</p>
              <button
                onClick={() => addPoint(side as 1 | 2)}
                disabled={state.finished}
                className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3 text-lg font-black text-white shadow-md active:scale-95 disabled:opacity-40"
              >
                +1
              </button>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-xl bg-gray-50 px-4 py-2 text-center text-sm text-gray-600">
          {state.games.length > 0 ? `Games: ${formatSmashoffGames(state.games)}` : 'First game'}
          {state.finished && (
            <span className="ml-2 font-bold text-emerald-700">
              · {state.gamesWon[0] >= 2 ? p1 : p2} won
            </span>
          )}
        </div>
        <div className="mt-4 flex gap-2">
          <button onClick={undo} disabled={history.length === 0} className="flex items-center gap-1.5 rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 disabled:opacity-40">
            <Undo2 className="w-4 h-4" /> Undo
          </button>
          <button
            onClick={() => void saveResult()}
            disabled={!state.finished || saving}
            className="ml-auto flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40"
          >
            <Save className="w-4 h-4" /> Save result
          </button>
        </div>
      </div>
    </div>
  );
}
