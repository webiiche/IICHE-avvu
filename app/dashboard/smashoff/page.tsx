'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  Award, Calendar, Check, Copy, Globe, Pencil, Play, Plus, Power, QrCode, RefreshCw, Save, Settings, ShieldCheck, Shuffle, Trash2, Trophy, Users, X,
} from 'lucide-react';
import AdminEditDialog, { type AdminEdit } from '@/components/dashboard/AdminEditDialog';
import PortalLoadingScreen from '@/components/PortalLoadingScreen';
import SmashoffMatchCenter from '@/components/smashoff/SmashoffMatchCenter';
import { SmashoffProvider, useServerNow, useSmashoff } from '@/components/smashoff/SmashoffData';
import { secondsLeft } from '@/components/smashoff/SmashoffMatchCard';
import { fromDatetimeLocal, toDatetimeLocal } from '@/lib/datetime-local';
import { isEventLogisticsCommittee } from '@/lib/event-logistics';
import { isPortalAdmin } from '@/lib/permissions';
import { SMASHOFF_RESULTS } from '@/lib/event-reports/list';
import { createPlayerForm, parseFee, saveFormFee } from '@/lib/registration-fee';
import { formatPortalDateTime } from '@/lib/portal-date';
import {
  SMASHOFF_SITE_URL, computeSmashoffStandings, formatSmashoffGames, knockoutStage, matchSlots, roundRobinPairs, smashoffStageLabel, withByeLast,
  type SmashoffMatch, type SmashoffPlayer, type SmashoffSettings, type SmashoffStage,
} from '@/lib/smashoff';
import { createClient } from '@/lib/supabase/client';

type Tab = 'site' | 'setup' | 'players' | 'matches' | 'standings';
type Person = { id: string; name: string; email: string | null };

const INPUT = 'w-full px-3 py-2 border border-gray-300 rounded-xl bg-white text-sm text-gray-900';
const LABEL = 'block text-sm font-medium text-gray-700 mb-1';

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export default function SmashoffControlPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [access, setAccess] = useState<'admin' | 'manager' | 'umpire' | null>(null);

  useEffect(() => {
    void (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      const [{ data: profile }, { data: memberships }, { data: umpire }] = await Promise.all([
        supabase.from('profiles').select('role, is_admin, is_faculty').eq('id', user.id).maybeSingle(),
        supabase.from('committee_members').select('position, committees(name)').eq('user_id', user.id),
        supabase.from('smashoff_umpires').select('user_id').eq('user_id', user.id).maybeSingle(),
      ]);
      const manager =
        isPortalAdmin(profile) ||
        profile?.is_faculty === true ||
        ((memberships || []) as any[]).some((m) => {
          const committee = Array.isArray(m.committees) ? m.committees[0] : m.committees;
          return isEventLogisticsCommittee(committee?.name) && ['head', 'co_head'].includes(String(m.position));
        });
      if (isPortalAdmin(profile)) setAccess('admin');
      else if (manager) setAccess('manager');
      else if (umpire) setAccess('umpire');
      else {
        toast.error('Only Smash Off managers and umpires can open this');
        router.replace('/dashboard');
      }
    })();
  }, [router, supabase]);

  if (!access) return <PortalLoadingScreen message="Loading Smash Off Control…" variant="home" />;
  return (
    <SmashoffProvider>
      <ControlPanel isManager={access !== 'umpire'} isAdmin={access === 'admin'} />
    </SmashoffProvider>
  );
}

function ControlPanel({ isManager, isAdmin }: { isManager: boolean; isAdmin: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const { bundle, failed, refresh } = useSmashoff();
  const [tab, setTab] = useState<Tab>(isManager ? 'site' : 'matches');
  const [players, setPlayers] = useState<SmashoffPlayer[]>([]);
  const [umpires, setUmpires] = useState<string[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [forms, setForms] = useState<{ id: string; title: string }[]>([]);
  const [openMatchId, setOpenMatchId] = useState<string | null>(null);
  const [siteKey, setSiteKey] = useState(0);
  const [detailsEdit, setDetailsEdit] = useState<AdminEdit | null>(null);
  const [busy, setBusy] = useState(false);

  // Contact details are readable by managers only, so they are not part of the public data.
  const loadPlayers = useCallback(async () => {
    const { data, error } = await supabase.from('smashoff_players').select('*').order('created_at');
    if (error) toast.error('Could not load the players');
    else setPlayers((data || []) as SmashoffPlayer[]);
  }, [supabase]);
  const loadUmpires = useCallback(async () => {
    const { data } = await supabase.from('smashoff_umpires').select('user_id').order('created_at');
    setUmpires(((data || []) as { user_id: string }[]).map((u) => u.user_id));
  }, [supabase]);

  useEffect(() => {
    if (!isManager) return;
    void loadPlayers();
    void loadUmpires();
    void supabase.from('profiles').select('id, name, email').eq('approved', true).order('name').then(({ data }) => setPeople((data || []) as Person[]));
    void supabase.from('forms').select('id, title').order('created_at', { ascending: false }).limit(200).then(({ data }) => setForms((data || []) as { id: string; title: string }[]));
  }, [isManager, loadPlayers, loadUmpires, supabase]);

  /** Runs one change, reports the result and reloads what is on screen. */
  const run = useCallback(
    async (work: () => PromiseLike<{ error: { message: string } | null }>, done?: string): Promise<boolean> => {
      setBusy(true);
      const { error } = await work();
      if (error) toast.error(error.message);
      else {
        if (done) toast.success(done);
        await Promise.all([refresh(), isManager ? loadPlayers() : null]);
      }
      setBusy(false);
      return !error;
    },
    [isManager, loadPlayers, refresh],
  );
  const saveSettings = useCallback(
    (values: Partial<SmashoffSettings>, done: string) =>
      run(() => supabase.from('smashoff_settings').update({ ...values, updated_at: new Date().toISOString() }).eq('id', 1), done),
    [run, supabase],
  );

  if (!bundle) {
    return failed ? (
      <div className="min-h-screen bg-mesh flex items-center justify-center p-4">
        <div className="glass rounded-2xl p-8 text-center space-y-4">
          <p className="text-gray-700">Smash Off could not be loaded.</p>
          <button type="button" onClick={() => void refresh()} className="btn-gradient-blue px-4 py-2 rounded-xl text-sm font-semibold">Try again</button>
        </div>
      </div>
    ) : (
      <PortalLoadingScreen message="Loading Smash Off Control…" variant="home" />
    );
  }

  const editDetails = (s: SmashoffSettings) =>
    setDetailsEdit({
      title: 'Edit Smash Off Details',
      note: 'Everything here shows on the Smash Off site as soon as you save. Umpires are in Setup & Portal Link.',
      fields: [
        { key: 'tournament_name', label: 'Tournament name', required: true },
        { key: 'venue', label: 'Venue' },
        { key: 'start_date', label: 'Start date & time', type: 'datetime-local' },
        { key: 'end_date', label: 'End date & time', type: 'datetime-local' },
        { key: 'description', label: 'Description / rules', type: 'textarea' },
        {
          key: 'fee', label: 'Registration fee per player (₹)', type: 'number', min: 0, step: 'any',
          help: bundle.form
            ? `Changes the fee on the form "${bundle.form.title}". 0 means free.`
            : 'There is no payment form yet. Enter a fee and one is made and linked for you. 0 means free.',
        },
        { key: 'registration_open', label: 'Registration', type: 'select', options: [{ value: 'yes', label: 'Open' }, { value: 'no', label: 'Closed' }] },
        { key: 'best_of', label: 'Sets in a match', type: 'select', options: [{ value: '1', label: 'One set' }, { value: '3', label: 'First to 2 sets (best of 3)' }, { value: '5', label: 'First to 3 sets (best of 5)' }] },
        { key: 'game_points', label: 'Points per set', type: 'number', required: true, min: 5, max: 30 },
        { key: 'max_points', label: 'Highest score', type: 'number', required: true, min: 5, max: 60, help: 'Win by 2 points. At the highest score the next point wins.' },
        { key: 'points_win', label: 'Table points: win', type: 'number', required: true, min: 0, max: 20 },
        { key: 'points_loss', label: 'Table points: loss', type: 'number', required: true, min: 0, max: 20 },
        { key: 'interval_seconds', label: 'Interval at half set (seconds)', type: 'number', required: true, min: 0, max: 600 },
        { key: 'game_break_seconds', label: 'Break between sets (seconds)', type: 'number', required: true, min: 0, max: 900 },
      ],
      values: {
        fee: String((bundle.form?.fee_paise || 0) / 100),
        registration_open: s.registration_open ? 'yes' : 'no',
        best_of: String(s.best_of),
        game_points: String(s.game_points),
        max_points: String(s.max_points),
        points_win: String(s.points_win),
        points_loss: String(s.points_loss),
        interval_seconds: String(s.interval_seconds),
        game_break_seconds: String(s.game_break_seconds),
        tournament_name: s.tournament_name,
        venue: s.venue || '',
        start_date: toDatetimeLocal(s.start_date),
        end_date: toDatetimeLocal(s.end_date),
        description: s.description || '',
      },
      save: async (v) => {
        if (v.start_date && v.end_date && v.end_date < v.start_date) {
          toast.error('The end cannot be before the start');
          return false;
        }
        if (Number(v.max_points) < Number(v.game_points)) {
          toast.error('The highest score cannot be lower than the points per set');
          return false;
        }
        const fee = parseFee(v.fee);
        if (fee === null) {
          toast.error('The fee must be 0 (free) or at least ₹1');
          return false;
        }
        let newForm: string | null = null;
        try {
          if (bundle.form) {
            if (fee !== bundle.form.fee_paise / 100) await saveFormFee(supabase, bundle.form.id, fee);
          } else if (fee > 0) {
            newForm = await createPlayerForm(supabase, `${v.tournament_name.trim()} registration`, v.description.trim() || null, fee);
          }
        } catch (e) {
          toast.error(e instanceof Error ? e.message : 'The registration fee was not saved.');
          return false;
        }
        const saved = await saveSettings(
          {
            ...(newForm ? { registration_form_id: newForm } : {}),
            registration_open: v.registration_open === 'yes',
            best_of: Number(v.best_of),
            game_points: Number(v.game_points),
            max_points: Number(v.max_points),
            points_win: Number(v.points_win),
            points_loss: Number(v.points_loss),
            interval_seconds: Number(v.interval_seconds),
            game_break_seconds: Number(v.game_break_seconds),
            tournament_name: v.tournament_name.trim() || "Smash Off '26",
            venue: v.venue.trim() || null,
            start_date: fromDatetimeLocal(v.start_date),
            end_date: fromDatetimeLocal(v.end_date),
            description: v.description.trim() || null,
          },
          'Details saved',
        );
        // The Setup boxes and the site preview are drawn again with the new details.
        if (saved) {
          setSiteKey((k) => k + 1);
          if (newForm) setForms((list) => [{ id: newForm as string, title: `${v.tournament_name.trim()} registration` }, ...list]);
        } else if (newForm) {
          await supabase.from('forms').delete().eq('id', newForm);
        }
        return saved;
      },
    });

  const approved = players.filter((p) => p.status === 'approved');
  const pending = players.filter((p) => p.status === 'pending');
  const openMatch = bundle.matches.find((m) => m.id === openMatchId);
  const tabs: { id: Tab; label: string; icon: typeof Users }[] = [
    { id: 'site', label: 'Smash Off Site', icon: Globe },
    ...(isManager
      ? [
          { id: 'setup' as const, label: 'Setup & Portal Link', icon: Settings },
          { id: 'players' as const, label: `Players (${approved.length}${pending.length ? ` · ${pending.length} new` : ''})`, icon: Users },
        ]
      : []),
    { id: 'matches', label: `${isManager ? 'Matches' : 'Umpire Center'} (${bundle.matches.length})`, icon: Calendar },
    ...(isManager ? [{ id: 'standings' as const, label: 'Points Table & Winners', icon: Award }] : []),
  ];

  return (
    <div className="min-h-screen bg-mesh overflow-x-clip">
      <nav className="glass-strong shadow-lg shadow-indigo-500/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap justify-between min-h-16 py-2 items-center gap-3">
          <h1 className="text-xl sm:text-2xl font-bold text-gradient-warm flex items-center gap-2">
            <Trophy className="w-6 h-6" /> Smash Off Control Panel
          </h1>
          <div className="flex flex-wrap items-center gap-3">
            <a href={SMASHOFF_RESULTS} target="_blank" rel="noreferrer" className="px-3.5 py-2 rounded-xl bg-white/80 border border-indigo-200 text-indigo-700 text-sm font-semibold hover:bg-white transition">
              Open results page ↗
            </a>
            {isAdmin && (
              <button type="button" onClick={() => editDetails(bundle.settings)} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-indigo-200 bg-white text-indigo-700 text-sm font-semibold hover:bg-indigo-50">
                <Pencil className="w-4 h-4" /> Edit Details
              </button>
            )}
            {isManager && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveSettings({ is_active: !bundle.settings.is_active }, bundle.settings.is_active ? 'Tournament deactivated' : 'Tournament activated')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${bundle.settings.is_active ? 'btn-gradient-red' : 'btn-gradient-green'}`}
              >
                <Power className="w-4 h-4" /> {bundle.settings.is_active ? 'Deactivate' : 'Activate'}
              </button>
            )}
            <Link href="/dashboard/events" className="text-sm text-gray-600 hover:text-indigo-600 transition">← Events</Link>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="flex flex-wrap gap-2">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition ${tab === id ? 'bg-indigo-600 text-white shadow-md' : 'glass text-gray-700 hover:bg-white/80'}`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>

        {tab === 'site' && (
          <div className="glass rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2"><Globe className="w-5 h-5 text-indigo-600" /> Smash Off public site</h2>
                <p className="text-xs text-gray-500">This is what players and spectators see. Scores show up here point by point.</p>
              </div>
              <button type="button" onClick={() => setSiteKey((k) => k + 1)} className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-gray-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-gray-50">
                <RefreshCw className="w-3.5 h-3.5" /> Reload
              </button>
            </div>
            <iframe key={siteKey} src="/smashoff" title="Smash Off public site" className="w-full h-[78vh] rounded-xl border border-gray-200" />
          </div>
        )}
        {tab === 'setup' && isManager && (
          <SetupTab
            key={siteKey}
            settings={bundle.settings}
            forms={forms}
            people={people}
            umpires={umpires}
            busy={busy}
            saveSettings={saveSettings}
            onUmpiresChanged={loadUmpires}
          />
        )}
        {tab === 'players' && isManager && (
          <PlayersTab isAdmin={isAdmin} players={players} settings={bundle.settings} forms={forms} busy={busy} run={run} saveSettings={saveSettings} />
        )}
        {tab === 'matches' && <MatchesTab isManager={isManager} isAdmin={isAdmin} busy={busy} run={run} onOpen={setOpenMatchId} />}
        {tab === 'standings' && isManager && <AwardsTab busy={busy} saveSettings={saveSettings} />}
      </div>

      {detailsEdit && <AdminEditDialog edit={detailsEdit} onClose={() => setDetailsEdit(null)} />}
      {openMatch && <SmashoffMatchCenter match={openMatch} isManager={isManager} onClose={() => setOpenMatchId(null)} />}
    </div>
  );
}

type SaveSettings = (values: Partial<SmashoffSettings>, done: string) => Promise<boolean>;
type Run = (work: () => PromiseLike<{ error: { message: string } | null }>, done?: string) => Promise<boolean>;

function SetupTab({
  settings, forms, people, umpires, busy, saveSettings, onUmpiresChanged,
}: {
  settings: SmashoffSettings;
  forms: { id: string; title: string }[];
  people: Person[];
  umpires: string[];
  busy: boolean;
  saveSettings: SaveSettings;
  onUmpiresChanged: () => Promise<void>;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [draft, setDraft] = useState(() => ({
    tournament_name: settings.tournament_name,
    venue: settings.venue || '',
    start_date: toDatetimeLocal(settings.start_date),
    end_date: toDatetimeLocal(settings.end_date),
    registration_form_id: settings.registration_form_id || '',
    description: settings.description || '',
    points_win: String(settings.points_win),
    points_loss: String(settings.points_loss),
    best_of: String(settings.best_of),
    game_points: String(settings.game_points),
    max_points: String(settings.max_points),
    interval_seconds: String(settings.interval_seconds),
    game_break_seconds: String(settings.game_break_seconds),
  }));
  const [umpireId, setUmpireId] = useState('');
  const [qr, setQr] = useState<string | null>(null);
  const set = (key: keyof typeof draft) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [key]: e.target.value }));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(draft.max_points) < Number(draft.game_points)) {
      toast.error('The highest score cannot be lower than the points per set');
      return;
    }
    void saveSettings(
      {
        tournament_name: draft.tournament_name.trim() || "Smash Off '26",
        venue: draft.venue.trim() || null,
        start_date: draft.start_date ? new Date(draft.start_date).toISOString() : null,
        end_date: draft.end_date ? new Date(draft.end_date).toISOString() : null,
        registration_form_id: draft.registration_form_id || null,
        description: draft.description.trim() || null,
        points_win: Number(draft.points_win),
        points_loss: Number(draft.points_loss),
        best_of: Number(draft.best_of),
        game_points: Number(draft.game_points),
        max_points: Number(draft.max_points),
        interval_seconds: Number(draft.interval_seconds),
        game_break_seconds: Number(draft.game_break_seconds),
      },
      'Tournament settings saved',
    );
  };

  const changeUmpire = async (userId: string, add: boolean) => {
    const table = supabase.from('smashoff_umpires');
    const { error } = add ? await table.insert({ user_id: userId }) : await table.delete().eq('user_id', userId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(add ? 'Umpire added' : 'Umpire removed');
    setUmpireId('');
    await onUmpiresChanged();
  };

  const showQr = async () => {
    try {
      const QRCode = (await import('qrcode')).default;
      setQr(await QRCode.toDataURL(SMASHOFF_SITE_URL, { width: 640, margin: 2 }));
    } catch {
      toast.error('Could not make the QR code');
    }
  };

  const numberBox = (key: keyof typeof draft, label: string, min: number, max: number) => (
    <label>
      <span className="block text-xs font-medium text-gray-700 mb-1">{label}</span>
      <input type="number" required min={min} max={max} value={draft[key]} onChange={set(key)} className={INPUT} />
    </label>
  );

  return (
    <div className="space-y-6">
      <form onSubmit={save} className="glass rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-gradient">Tournament Details &amp; Scoring Rules</h2>
            <p className="text-sm text-gray-500">Badminton, women&apos;s singles. Changes show on the Smash Off site as soon as you save.</p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (!confirm('Clear the champion, runners-up and table topper banners? Players and matches stay.')) return;
              void saveSettings(
                { is_active: true, winner_player_id: null, runner_up_player_id: null, second_runner_up_player_id: null, winner_note: null, topper_player_id: null, topper_note: null },
                'Winner banners cleared',
              );
            }}
            className="px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-sm font-semibold hover:bg-amber-100"
          >
            Start Next Event (Clear Winner Banner)
          </button>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <label><span className={LABEL}>Tournament Name</span><input required value={draft.tournament_name} onChange={set('tournament_name')} className={INPUT} /></label>
          <label><span className={LABEL}>Venue / Courts</span><input value={draft.venue} onChange={set('venue')} placeholder="Indoor badminton court" className={INPUT} /></label>
          <label><span className={LABEL}>Start Date &amp; Time</span><input type="datetime-local" value={draft.start_date} onChange={set('start_date')} className={INPUT} /></label>
          <label><span className={LABEL}>End Date &amp; Time</span><input type="datetime-local" value={draft.end_date} onChange={set('end_date')} className={INPUT} /></label>
          <label className="md:col-span-2">
            <span className={LABEL}>Linked Registration Form (Portal Form)</span>
            <select value={draft.registration_form_id} onChange={set('registration_form_id')} className={INPUT}>
              <option value="">None (use the short form on the Smash Off site)</option>
              {forms.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}
            </select>
          </label>
        </div>
        <label className="block">
          <span className={LABEL}>Description / Rules</span>
          <textarea rows={3} value={draft.description} onChange={set('description')} className={INPUT} />
        </label>
        <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-100">
          <h3 className="font-semibold text-indigo-950 mb-2">Badminton scoring</h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <label>
              <span className="block text-xs font-medium text-gray-700 mb-1">Sets in a match</span>
              <select value={draft.best_of} onChange={set('best_of')} className={INPUT}>
                <option value="1">One set</option>
                <option value="3">First to 2 sets (best of 3)</option>
                <option value="5">First to 3 sets (best of 5)</option>
              </select>
            </label>
            {numberBox('game_points', 'Points per set', 5, 30)}
            {numberBox('max_points', 'Highest score', 5, 60)}
            {numberBox('points_win', 'Table points: win', 0, 20)}
            {numberBox('points_loss', 'Table points: loss', 0, 20)}
          </div>
          <p className="mt-2 text-xs text-gray-600">Win by 2 points. At the highest score the next point wins. Normal badminton is best of 3, 21 points, highest 30.</p>
        </div>
        <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-100">
          <h3 className="font-semibold text-indigo-950 mb-2">Rest breaks (countdown starts by itself)</h3>
          <div className="grid grid-cols-2 gap-4 max-w-md">
            {numberBox('interval_seconds', 'Interval at half set (seconds)', 0, 600)}
            {numberBox('game_break_seconds', 'Between sets (seconds)', 0, 900)}
          </div>
        </div>
        <button type="submit" disabled={busy} className="btn-gradient-blue px-6 py-2.5 rounded-xl font-semibold inline-flex items-center gap-2 disabled:opacity-50">
          <Save className="w-4 h-4" /> {busy ? 'Saving…' : 'Save Tournament Details'}
        </button>
      </form>

      <div className="glass rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-indigo-600" /> Umpires</h2>
          <p className="text-sm text-gray-500">Umpires run the toss and score matches. Admins, faculty and Event &amp; Logistics heads and co-heads can always do it.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={umpireId} onChange={(e) => setUmpireId(e.target.value)} aria-label="Portal member" className={`${INPUT} flex-1 min-w-[220px]`}>
            <option value="">Select a portal member…</option>
            {people.filter((p) => !umpires.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}{p.email ? ` (${p.email})` : ''}</option>)}
          </select>
          <button type="button" disabled={!umpireId} onClick={() => void changeUmpire(umpireId, true)} className="btn-gradient-blue px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-50">+ Add Umpire</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {umpires.length === 0 && <p className="text-sm text-gray-500">No umpires added yet.</p>}
          {umpires.map((id) => {
            const name = people.find((p) => p.id === id)?.name || 'Portal member';
            return (
              <span key={id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-100 text-sm font-semibold text-indigo-950">
                {name}
                <button type="button" onClick={() => void changeUmpire(id, false)} aria-label={`Remove umpire ${name}`} className="text-red-500 hover:text-red-700"><X className="w-3.5 h-3.5" /></button>
              </span>
            );
          })}
        </div>
      </div>

      <div className="glass rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-gray-900">Share the Smash Off site</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(SMASHOFF_SITE_URL).then(() => toast.success('Link copied'), () => toast.error('Could not copy the link'))}
            className="px-4 py-2 rounded-xl bg-white border border-indigo-200 text-indigo-700 text-sm font-semibold inline-flex items-center gap-2"
          >
            <Copy className="w-4 h-4" /> Copy link
          </button>
          <button type="button" onClick={() => void showQr()} className="px-4 py-2 rounded-xl bg-white border border-indigo-200 text-indigo-700 text-sm font-semibold inline-flex items-center gap-2">
            <QrCode className="w-4 h-4" /> Show QR
          </button>
        </div>
        {qr && (
          <div>
            <img src={qr} alt="QR code for the Smash Off site" className="w-52 h-52 rounded-xl bg-white p-2" />
            <a href={qr} download="smashoff-qr.png" className="mt-2 inline-block text-sm font-semibold text-indigo-600">Download QR</a>
          </div>
        )}
      </div>
    </div>
  );
}

const EMPTY_PLAYER = { name: '', phone: '', roll_number: '', group_name: 'Group A' };

function PlayersTab({
  isAdmin, players, settings, forms, busy, run, saveSettings,
}: {
  isAdmin: boolean;
  players: SmashoffPlayer[];
  settings: SmashoffSettings;
  forms: { id: string; title: string }[];
  busy: boolean;
  run: Run;
  saveSettings: SaveSettings;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [adding, setAdding] = useState(false);
  const [adminEdit, setAdminEdit] = useState<AdminEdit | null>(null);
  const [draft, setDraft] = useState(EMPTY_PLAYER);
  const approved = players.filter((p) => p.status === 'approved');
  const waiting = players.filter((p) => p.status === 'pending');
  const rejected = players.filter((p) => p.status === 'rejected');
  const linked = forms.find((f) => f.id === settings.registration_form_id);

  const editPlayer = (p: SmashoffPlayer) =>
    setAdminEdit({
      title: 'Edit Player',
      fields: [
        { key: 'name', label: 'Name', required: true },
        { key: 'phone', label: 'Phone', type: 'tel' },
        { key: 'email', label: 'Email', type: 'email' },
        { key: 'roll_number', label: 'Roll number' },
        { key: 'group_name', label: 'Group' },
        {
          key: 'status',
          label: 'Status',
          type: 'select',
          options: [{ value: 'approved', label: 'Approved' }, { value: 'pending', label: 'Waiting for approval' }, { value: 'rejected', label: 'Rejected' }],
        },
      ],
      values: {
        name: p.name, phone: p.phone || '', email: p.email || '', roll_number: p.roll_number || '', group_name: p.group_name || 'Group A', status: p.status,
      },
      save: async (v) => {
        if (!v.name.trim()) {
          toast.error('Enter the name');
          return false;
        }
        return run(
          () =>
            supabase.from('smashoff_players').update({
              name: v.name.trim(),
              phone: v.phone.trim() || null,
              email: v.email.trim() || null,
              roll_number: v.roll_number.trim() || null,
              group_name: v.group_name.trim() || 'Group A',
              status: v.status,
            }).eq('id', p.id),
          'Player saved',
        );
      },
    });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const values = {
      name: draft.name.trim(),
      phone: draft.phone.trim() || null,
      roll_number: draft.roll_number.trim() || null,
      group_name: draft.group_name.trim() || 'Group A',
    };
    if (!values.name) return;
    if (await run(() => supabase.from('smashoff_players').insert({ ...values, status: 'approved' }), 'Player added')) setAdding(false);
  };
  const setStatus = (p: SmashoffPlayer, status: SmashoffPlayer['status']) =>
    void run(() => supabase.from('smashoff_players').update({ status }).eq('id', p.id), status === 'approved' ? 'Player approved' : 'Player rejected');
  const sync = async () => {
    let added = 0;
    const saved = await run(async () => {
      const result = await supabase.rpc('smashoff_sync_registrations');
      added = Number(result.data || 0);
      return result;
    });
    if (saved) toast.success(added > 0 ? `${added} registration${added === 1 ? '' : 's'} added as players` : 'Every registration is already a player');
  };
  const contact = (p: SmashoffPlayer) => [p.roll_number, p.phone, p.email].filter(Boolean).join(' · ');

  return (
    <div className="space-y-6">
      <div className="glass rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-gradient">Players &amp; Registration</h2>
            <p className="text-sm text-gray-500">
              {linked ? <>Registrations on the form &quot;{linked.title}&quot; become players by themselves.</> : 'No portal form is linked, so the short form on the Smash Off site is used and each entry waits for your approval.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void saveSettings({ registration_open: !settings.registration_open }, settings.registration_open ? 'Registration closed' : 'Registration opened')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold ${settings.registration_open ? 'btn-gradient-red' : 'btn-gradient-green'}`}
            >
              {settings.registration_open ? 'Close Registration' : 'Open Registration'}
            </button>
            {settings.registration_form_id && (
              <button type="button" disabled={busy} onClick={() => void sync()} className="btn-gradient-green px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50">
                <RefreshCw className="w-4 h-4" /> Sync from Portal Form
              </button>
            )}
            <button type="button" onClick={() => { setDraft(EMPTY_PLAYER); setAdding(true); }} className="btn-gradient-blue px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2"><Plus className="w-4 h-4" /> Add Player</button>
          </div>
        </div>
        {linked && <p className="text-xs text-gray-500">Closing registration hides the Register button on the Smash Off site. To stop entries from people who already have the form link, also turn the form off in Forms.</p>}
      </div>

      {waiting.length > 0 && (
        <div className="glass rounded-2xl p-6 border-l-4 border-amber-500 space-y-3">
          <h3 className="font-bold text-lg text-gray-900">Pending Approval ({waiting.length})</h3>
          {waiting.map((p) => (
            <div key={p.id} className="bg-white rounded-xl p-4 flex flex-wrap justify-between items-center gap-3">
              <div>
                <p className="font-bold text-gray-900">{p.name}</p>
                <p className="text-xs text-gray-500">{contact(p) || 'No contact details'}</p>
              </div>
              <div className="flex gap-2">
                {isAdmin && <button type="button" onClick={() => editPlayer(p)} aria-label={`Edit ${p.name}`} className="p-1.5 text-indigo-600"><Pencil className="w-4 h-4" /></button>}
                <button type="button" disabled={busy} onClick={() => setStatus(p, 'approved')} className="btn-gradient-green px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1"><Check className="w-4 h-4" /> Approve</button>
                <button type="button" disabled={busy} onClick={() => setStatus(p, 'rejected')} className="btn-gradient-red px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1"><X className="w-4 h-4" /> Reject</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {approved.length === 0 && <div className="glass rounded-2xl p-10 text-center text-gray-500">No players yet.</div>}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {approved.map((p) => (
          <div key={p.id} className="glass-strong rounded-2xl p-5 flex justify-between items-start gap-2">
            <div className="min-w-0">
              <h3 className="font-bold text-gray-900 text-lg break-words">{p.name}</h3>
              <p className="text-xs text-gray-500">{p.group_name || 'Group A'}</p>
              <p className="text-xs text-gray-500 break-words">{contact(p)}</p>
            </div>
            <div className="flex gap-1">
              {isAdmin && <button type="button" onClick={() => editPlayer(p)} aria-label={`Edit ${p.name}`} className="p-1.5 text-indigo-600"><Pencil className="w-4 h-4" /></button>}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (confirm(`Remove ${p.name}? Their matches and scores are deleted too.`)) void run(() => supabase.from('smashoff_players').delete().eq('id', p.id), 'Player removed');
                }}
                aria-label={`Remove ${p.name}`}
                className="p-1.5 text-red-500 hover:text-red-700"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
      {rejected.length > 0 && (
        <details className="glass rounded-2xl p-5">
          <summary className="cursor-pointer text-sm font-semibold text-gray-700">Rejected ({rejected.length})</summary>
          {rejected.map((p) => (
            <p key={p.id} className="mt-3 flex items-center justify-between gap-3 text-sm text-gray-700">
              {p.name}
              <button type="button" disabled={busy} onClick={() => setStatus(p, 'approved')} className="font-semibold text-indigo-600">Approve</button>
            </p>
          ))}
        </details>
      )}

      {adminEdit && <AdminEditDialog edit={adminEdit} onClose={() => setAdminEdit(null)} />}
      {adding && createPortal(
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Player details">
          <form onSubmit={save} className="glass-strong rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-xl font-bold text-gray-900">Add Player</h3>
            <label className="block"><span className={LABEL}>Name</span><input required autoFocus maxLength={100} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={INPUT} /></label>
            <label className="block"><span className={LABEL}>Phone</span><input type="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} className={INPUT} /></label>
            <label className="block"><span className={LABEL}>Roll number</span><input value={draft.roll_number} onChange={(e) => setDraft({ ...draft, roll_number: e.target.value })} className={INPUT} /></label>
            <label className="block"><span className={LABEL}>Group</span><input value={draft.group_name} onChange={(e) => setDraft({ ...draft, group_name: e.target.value })} className={INPUT} /></label>
            <div className="flex gap-2">
              <button type="submit" disabled={busy} className="flex-1 btn-gradient-blue py-2 rounded-xl font-semibold disabled:opacity-50">Save</button>
              <button type="button" onClick={() => setAdding(false)} className="flex-1 py-2 rounded-xl bg-gray-200 text-gray-800 font-semibold">Cancel</button>
            </div>
          </form>
        </div>,
        document.body,
      )}
    </div>
  );
}

function MatchesTab({ isManager, isAdmin, busy, run, onOpen }: { isManager: boolean; isAdmin: boolean; busy: boolean; run: Run; onOpen: (id: string) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const { bundle } = useSmashoff();
  const now = useServerNow(!!bundle?.matches.some((m) => m.status === 'live' && m.break_until));
  const [adding, setAdding] = useState(false);
  const [adminEdit, setAdminEdit] = useState<AdminEdit | null>(null);
  const [minutes, setMinutes] = useState('30');
  const [courts, setCourts] = useState('1');
  const [topN, setTopN] = useState('4');
  const [draft, setDraft] = useState({ p1: '', p2: '', stage: 'group' as SmashoffStage, group: 'Group A', court: '', when: '' });
  if (!bundle) return null;
  const { players, matches, settings } = bundle;
  const knockout = matches.filter((m) => m.stage !== 'group');
  const lastRound = Math.max(0, ...knockout.map((m) => m.round));

  const insert = (rows: Record<string, unknown>[], done: string) => run(() => supabase.from('smashoff_matches').insert(rows), done);

  const roundRobin = async () => {
    const have = new Set(matches.filter((m) => m.stage === 'group').map((m) => [m.player1_id, m.player2_id].sort().join()));
    const groups = [...new Set(players.map((p) => p.group_name || 'Group A'))].sort();
    const pairs = groups.flatMap((g) => roundRobinPairs(players.filter((p) => (p.group_name || 'Group A') === g).map((p) => p.id)));
    const missing = pairs.filter((pair) => !have.has([...pair].sort().join()));
    if (missing.length === 0) {
      toast.error(pairs.length === 0 ? 'Each group needs at least 2 players' : 'Every group match is already there');
      return;
    }
    const courtCount = Math.max(1, Math.round(Number(courts)) || 1);
    const gap = Math.max(5, Number(minutes) || 30) * 60000;
    // New matches go after the ones already scheduled.
    const taken = matches.filter((m) => m.stage === 'group' && m.scheduled_at).map((m) => new Date(m.scheduled_at as string).getTime() + gap);
    const first = settings.start_date ? Math.max(new Date(settings.start_date).getTime(), ...taken) : null;
    const rows = matchSlots(missing, courtCount).flatMap((slot, s) =>
      slot.map(([a, b], c) => ({
        stage: 'group',
        round: 1,
        group_name: players.find((p) => p.id === a)?.group_name || 'Group A',
        player1_id: a,
        player2_id: b,
        court: courtCount > 1 ? String(c + 1) : null,
        scheduled_at: first === null ? null : new Date(first + s * gap).toISOString(),
      })),
    );
    await insert(rows, `${rows.length} group ${rows.length === 1 ? 'match' : 'matches'} made`);
  };

  /** Pairs neighbours in the list. With an odd number the last one gets a bye. */
  const drawRows = (ids: string[], round: number) => {
    const stage = knockoutStage(ids.length);
    const rows: Record<string, unknown>[] = [];
    for (let i = 0; i < ids.length; i += 2) {
      const bye = i + 1 >= ids.length;
      rows.push({ stage, round, player1_id: ids[i], player2_id: bye ? null : ids[i + 1], status: bye ? 'completed' : 'scheduled', winner_id: bye ? ids[i] : null });
    }
    return rows;
  };

  const startKnockout = async (ids: string[]) => {
    if (ids.length < 2) {
      toast.error('At least 2 players are needed');
      return;
    }
    if (knockout.length > 0) {
      if (!confirm(`This deletes the ${knockout.length} knockout matches made so far, with their scores, and draws again. Continue?`)) return;
      const { error } = await supabase.from('smashoff_matches').delete().neq('stage', 'group');
      if (error) {
        toast.error(error.message);
        return;
      }
    }
    await insert(drawRows(ids, 1), 'Knockout drawn');
  };

  const knockoutFromTable = () => {
    const table = computeSmashoffStandings(players, matches, { win: settings.points_win, loss: settings.points_loss });
    const groups = [...new Set(table.map((r) => r.groupName))].sort();
    // The best of every group first, then the second of every group, and so on.
    const ranked = table
      .map((r) => ({ id: r.playerId, place: table.filter((x) => x.groupName === r.groupName).indexOf(r), group: groups.indexOf(r.groupName) }))
      .sort((a, b) => a.place - b.place || a.group - b.group)
      .slice(0, Number(topN))
      .map((r) => r.id);
    if (matches.some((m) => m.stage === 'group' && m.status !== 'completed') && !confirm('Some group matches are not finished. Use the table as it is now?')) return;
    // First plays last, second plays second last.
    const seeded: string[] = [];
    while (ranked.length > 1) seeded.push(ranked.shift() as string, ranked.pop() as string);
    void startKnockout([...seeded, ...ranked]);
  };

  const nextRound = async () => {
    const current = knockout.filter((m) => m.round === lastRound);
    if (current.length === 0) {
      toast.error('Draw the knockout first');
      return;
    }
    if (current.some((m) => m.status !== 'completed' || !m.winner_id)) {
      toast.error('Finish every match of this round first');
      return;
    }
    const winners = current.map((m) => m.winner_id as string);
    if (winners.length < 2) {
      toast.success('The final is over. Announce the winner in Points Table & Winners.');
      return;
    }
    const hadBye = new Set(knockout.filter((m) => !m.player2_id).map((m) => m.player1_id as string));
    await insert(drawRows(withByeLast(winners, hadBye), lastRound + 1), 'Next round drawn');
  };

  const addMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.p1 === draft.p2) {
      toast.error('Pick two different players');
      return;
    }
    const saved = await insert(
      [{
        stage: draft.stage,
        round: draft.stage === 'group' ? 1 : Math.max(1, lastRound),
        group_name: draft.stage === 'group' ? draft.group.trim() || 'Group A' : null,
        player1_id: draft.p1,
        player2_id: draft.p2,
        court: draft.court.trim() || null,
        scheduled_at: draft.when ? new Date(draft.when).toISOString() : null,
      }],
      'Match added',
    );
    if (saved) {
      setAdding(false);
      setDraft({ ...draft, p1: '', p2: '' });
    }
  };

  const editMatch = (m: SmashoffMatch) => {
    // The score and the winner belong to these two players, so they stay once the match has begun.
    const begun = m.status !== 'scheduled' || !!m.toss_at;
    const options = players.map((p) => ({ value: p.id, label: p.name }));
    for (const [id, name] of [[m.player1_id, m.player1_name], [m.player2_id, m.player2_name]]) {
      if (id && !options.some((o) => o.value === id)) options.push({ value: id, label: name || 'Player' });
    }
    setAdminEdit({
      title: 'Edit Match',
      note: begun && m.player2_id
        ? 'The players cannot be swapped after the toss. To swap them, first use Reset Match in the Match Center. Scores are changed there too.'
        : undefined,
      fields: [
        { key: 'player1_id', label: 'Player 1', type: 'select', options, required: true, locked: begun },
        { key: 'player2_id', label: 'Player 2', type: 'select', options: m.player2_id ? options : [{ value: '', label: 'Bye' }], required: !!m.player2_id, locked: begun },
        {
          key: 'stage',
          label: 'Stage',
          type: 'select',
          options: [
            { value: 'group', label: 'Group Stage' },
            { value: 'knockout', label: 'Knockout Round' },
            { value: 'quarterfinal', label: 'Quarterfinal' },
            { value: 'semifinal', label: 'Semifinal' },
            { value: 'final', label: 'Final' },
          ],
        },
        { key: 'group_name', label: 'Group (group stage only)' },
        { key: 'round', label: 'Round number (used to draw the next round)', type: 'number', min: 1, required: true },
        { key: 'court', label: 'Court' },
        { key: 'scheduled_at', label: 'Date & time', type: 'datetime-local' },
      ],
      values: {
        player1_id: m.player1_id || '',
        player2_id: m.player2_id || '',
        stage: m.stage || 'group',
        group_name: m.group_name || '',
        round: String(m.round),
        court: m.court || '',
        scheduled_at: toDatetimeLocal(m.scheduled_at),
      },
      save: async (v) => {
        if (v.player1_id === v.player2_id) {
          toast.error('Pick two different players');
          return false;
        }
        return run(
          () =>
            supabase.from('smashoff_matches').update({
              ...(begun ? {} : { player1_id: v.player1_id, player2_id: v.player2_id }),
              stage: v.stage,
              group_name: v.stage === 'group' ? v.group_name.trim() || 'Group A' : null,
              round: Math.max(1, Number(v.round) || 1),
              court: v.court.trim() || null,
              scheduled_at: fromDatetimeLocal(v.scheduled_at),
            }).eq('id', m.id),
          'Match saved',
        );
      },
    });
  };

  const playerOptions = players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>);
  const small = 'w-20 px-2 py-1.5 border border-gray-300 rounded-lg bg-white text-sm text-gray-900';

  return (
    <div className="space-y-6">
      <div className="glass rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap justify-between items-start gap-3">
          <div>
            <h2 className="text-xl font-bold text-gradient">{isManager ? 'Match Schedule & Umpire Scoring' : 'Umpire Center'}</h2>
            <p className="text-sm text-gray-500">Open a match to do the toss and score it point by point.</p>
          </div>
          {isManager && <button type="button" onClick={() => setAdding(true)} className="btn-gradient-blue px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2"><Plus className="w-4 h-4" /> Add Match</button>}
        </div>
        {isManager && (
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-gray-200 bg-white/70 p-4 space-y-3">
              <h3 className="font-semibold text-gray-900">Group stage: everyone plays everyone in their group</h3>
              <div className="flex flex-wrap items-end gap-3 text-xs text-gray-700">
                <label>Minutes per match<br /><input type="number" min={5} value={minutes} onChange={(e) => setMinutes(e.target.value)} className={small} /></label>
                <label>Courts<br /><input type="number" min={1} max={10} value={courts} onChange={(e) => setCourts(e.target.value)} className={small} /></label>
                <button type="button" disabled={busy} onClick={() => void roundRobin()} className="px-4 py-2 rounded-xl border border-indigo-200 bg-white text-indigo-700 text-sm font-semibold hover:bg-indigo-50 disabled:opacity-50">Auto-Generate Round-Robin</button>
              </div>
              {!settings.start_date && <p className="text-xs text-gray-500">Set the start date in Setup to give the matches times.</p>}
            </div>
            <div className="rounded-xl border border-gray-200 bg-white/70 p-4 space-y-3">
              <h3 className="font-semibold text-gray-900">Knockout: the loser is out</h3>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" disabled={busy} onClick={() => void startKnockout(shuffle(players.map((p) => p.id)))} className="px-3 py-2 rounded-xl border border-indigo-200 bg-white text-indigo-700 text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-indigo-50 disabled:opacity-50"><Shuffle className="w-4 h-4" /> Random draw, all players</button>
                <span className="inline-flex items-center gap-1.5">
                  <button type="button" disabled={busy} onClick={knockoutFromTable} className="px-3 py-2 rounded-xl border border-indigo-200 bg-white text-indigo-700 text-sm font-semibold hover:bg-indigo-50 disabled:opacity-50">Draw from points table</button>
                  <select value={topN} onChange={(e) => setTopN(e.target.value)} aria-label="How many players go through" className={small}>
                    <option value="2">Top 2</option>
                    <option value="4">Top 4</option>
                    <option value="8">Top 8</option>
                    <option value="16">Top 16</option>
                  </select>
                </span>
                <button type="button" disabled={busy || knockout.length === 0} onClick={() => void nextRound()} className="px-3 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"><Play className="w-4 h-4" /> Draw next round</button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        {matches.length === 0 && <div className="glass rounded-2xl p-10 text-center text-gray-500">No matches scheduled yet.</div>}
        {matches.map((m) => {
          const rest = m.status === 'live' ? secondsLeft(m.break_until, now) : 0;
          return (
            <div key={m.id} className="glass-strong rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                  <span className="uppercase font-semibold text-indigo-700">{smashoffStageLabel(m)}</span>
                  {m.scheduled_at && <span>· {formatPortalDateTime(m.scheduled_at)}</span>}
                  {m.court && <span>· Court {m.court}</span>}
                  {m.status === 'live' && (
                    <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold">
                      LIVE · Set {m.games.length + 1}: {(m.points || [0, 0]).join('-')}{rest > 0 ? ` · break ${rest}s` : ''}
                    </span>
                  )}
                  {m.status === 'completed' && <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">{m.player2_id ? 'FINISHED' : 'BYE'}</span>}
                  {m.toss_winner && m.status === 'scheduled' && <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">Toss: {m.toss_winner === 1 ? m.player1_name : m.player2_name}</span>}
                </div>
                <p className="text-lg font-bold text-gray-900 break-words">
                  <span className={m.winner_id && m.winner_id === m.player1_id ? 'text-emerald-700' : ''}>{m.player1_name || 'To be decided'}</span>
                  <span className="mx-2 text-sm font-semibold text-gray-500">vs</span>
                  <span className={m.winner_id && m.winner_id === m.player2_id ? 'text-emerald-700' : ''}>{m.player2_name || (m.status === 'completed' ? 'Bye' : 'To be decided')}</span>
                </p>
                {(m.games.length > 0 || m.end_reason) && (
                  <p className="text-sm text-gray-600">{[m.games.length > 0 && formatSmashoffGames(m.games), m.end_reason === 'walkover' ? 'Walkover' : m.end_reason === 'retired' && 'Retired'].filter(Boolean).join(' · ')}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => editMatch(m)}
                    aria-label={`Edit match ${m.player1_name} vs ${m.player2_name || 'bye'}`}
                    className="px-3 py-2 rounded-xl border border-indigo-200 bg-white text-indigo-700 text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-indigo-50"
                  >
                    <Pencil className="w-4 h-4" /> Edit
                  </button>
                )}
                {m.player2_id && <button type="button" onClick={() => onOpen(m.id)} className="btn-gradient-blue px-4 py-2 rounded-xl text-sm font-semibold">Umpire / Match Center</button>}
                {isManager && (
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Delete match ${m.player1_name} vs ${m.player2_name || 'bye'}`}
                    onClick={() => {
                      if (confirm(m.status === 'scheduled' ? 'Delete this match?' : 'Delete this match and its score?')) void run(() => supabase.from('smashoff_matches').delete().eq('id', m.id), 'Match deleted');
                    }}
                    className="p-2 text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {adminEdit && <AdminEditDialog edit={adminEdit} onClose={() => setAdminEdit(null)} />}
      {adding && createPortal(
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Schedule match">
          <form onSubmit={addMatch} className="glass-strong rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-xl font-bold text-gray-900">Schedule Match</h3>
            <select required aria-label="Player 1" value={draft.p1} onChange={(e) => setDraft({ ...draft, p1: e.target.value })} className={INPUT}><option value="">Select Player 1</option>{playerOptions}</select>
            <select required aria-label="Player 2" value={draft.p2} onChange={(e) => setDraft({ ...draft, p2: e.target.value })} className={INPUT}><option value="">Select Player 2</option>{playerOptions}</select>
            <div className="grid grid-cols-2 gap-2">
              <select aria-label="Stage" value={draft.stage} onChange={(e) => setDraft({ ...draft, stage: e.target.value as SmashoffStage })} className={INPUT}>
                <option value="group">Group Stage</option>
                <option value="knockout">Knockout Round</option>
                <option value="quarterfinal">Quarterfinal</option>
                <option value="semifinal">Semifinal</option>
                <option value="final">Final</option>
              </select>
              {draft.stage === 'group' && <input aria-label="Group" value={draft.group} onChange={(e) => setDraft({ ...draft, group: e.target.value })} placeholder="Group A" className={INPUT} />}
            </div>
            <label className="block"><span className={LABEL}>Date &amp; time</span><input type="datetime-local" value={draft.when} onChange={(e) => setDraft({ ...draft, when: e.target.value })} className={INPUT} /></label>
            <label className="block"><span className={LABEL}>Court</span><input value={draft.court} onChange={(e) => setDraft({ ...draft, court: e.target.value })} placeholder="1" className={INPUT} /></label>
            <div className="flex gap-2">
              <button type="submit" disabled={busy} className="flex-1 btn-gradient-blue py-2 rounded-xl font-semibold disabled:opacity-50">Create Match</button>
              <button type="button" onClick={() => setAdding(false)} className="flex-1 py-2 rounded-xl bg-gray-200 text-gray-800 font-semibold">Cancel</button>
            </div>
          </form>
        </div>,
        document.body,
      )}
    </div>
  );
}

function AwardsTab({ busy, saveSettings }: { busy: boolean; saveSettings: SaveSettings }) {
  const { bundle } = useSmashoff();
  const s = bundle?.settings;
  const [topper, setTopper] = useState(s?.topper_player_id || '');
  const [topperNote, setTopperNote] = useState(s?.topper_note || '');
  const [winner, setWinner] = useState(s?.winner_player_id || '');
  const [runnerUp, setRunnerUp] = useState(s?.runner_up_player_id || '');
  const [third, setThird] = useState(s?.second_runner_up_player_id || '');
  const [note, setNote] = useState(s?.winner_note || '');
  if (!bundle || !s) return null;
  const rows = computeSmashoffStandings(bundle.players, bundle.matches, { win: s.points_win, loss: s.points_loss });
  const final: SmashoffMatch | undefined = bundle.matches.find((m) => m.stage === 'final' && m.status === 'completed' && m.winner_id && m.player2_id);
  const options = bundle.players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>);
  const groups = [...new Set(rows.map((r) => r.groupName))].sort();

  return (
    <div className="space-y-6">
      <div className="glass rounded-2xl p-6 overflow-x-auto space-y-5">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <h2 className="text-xl font-bold text-gradient">Live Points Table (W: {s.points_win} · L: {s.points_loss})</h2>
          {rows[0] && rows[0].played > 0 && (
            <button type="button" onClick={() => setTopper(rows[0].playerId)} className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-semibold hover:bg-amber-200">Pick #1 ({rows[0].name}) as Table Topper</button>
          )}
        </div>
        {rows.length === 0 && <p className="text-sm text-gray-500">No players yet.</p>}
        {groups.map((g) => (
          <div key={g}>
            {groups.length > 1 && <h3 className="font-bold text-gray-900 mb-1">{g}</h3>}
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-gray-500">
                  {['#', 'Player', 'P', 'W', 'L', 'Sets', 'Points +/-', 'PTS'].map((h) => <th key={h} className="py-2 pr-3">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.filter((r) => r.groupName === g).map((r, i) => (
                  <tr key={r.playerId} className="border-b last:border-0 text-gray-700">
                    <td className="py-2.5 pr-3 font-semibold">{i + 1}</td>
                    <td className="py-2.5 pr-3 font-bold text-gray-900">{r.name}</td>
                    <td className="py-2.5 pr-3">{r.played}</td>
                    <td className="py-2.5 pr-3">{r.won}</td>
                    <td className="py-2.5 pr-3">{r.lost}</td>
                    <td className="py-2.5 pr-3">{r.gamesFor}-{r.gamesAgainst}</td>
                    <td className="py-2.5 pr-3">{r.pointsFor - r.pointsAgainst}</td>
                    <td className="py-2.5 font-extrabold text-indigo-700">{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      <div className="glass rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h2 className="text-xl font-bold text-gradient">Table Topper of the Day &amp; Final Winners</h2>
            <p className="text-sm text-gray-500">Winners stay on the Smash Off site until you start the next event.</p>
          </div>
          {final && (
            <button
              type="button"
              onClick={() => {
                setWinner(final.winner_id || '');
                setRunnerUp((final.winner_id === final.player1_id ? final.player2_id : final.player1_id) || '');
              }}
              className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-semibold hover:bg-amber-200"
            >
              Fill in from the final
            </button>
          )}
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <label><span className={LABEL}>Table Topper of the Day</span><select value={topper} onChange={(e) => setTopper(e.target.value)} className={INPUT}><option value="">None</option>{options}</select></label>
          <label><span className={LABEL}>Table Topper Note</span><input value={topperNote} onChange={(e) => setTopperNote(e.target.value)} className={INPUT} /></label>
          <label><span className={LABEL}>Champion</span><select value={winner} onChange={(e) => setWinner(e.target.value)} className={INPUT}><option value="">Not announced yet</option>{options}</select></label>
          <label><span className={LABEL}>Runner-Up</span><select value={runnerUp} onChange={(e) => setRunnerUp(e.target.value)} className={INPUT}><option value="">None</option>{options}</select></label>
          <label><span className={LABEL}>Second Runner-Up</span><select value={third} onChange={(e) => setThird(e.target.value)} className={INPUT}><option value="">None</option>{options}</select></label>
        </div>
        <label className="block"><span className={LABEL}>Winner Announcement Note</span><input value={note} onChange={(e) => setNote(e.target.value)} className={INPUT} /></label>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            const picked = [winner, runnerUp, third].filter(Boolean);
            if (new Set(picked).size !== picked.length) {
              toast.error('The champion and the two runners-up must be different players');
              return;
            }
            void saveSettings(
              { topper_player_id: topper || null, topper_note: topperNote.trim() || null, winner_player_id: winner || null, runner_up_player_id: runnerUp || null, second_runner_up_player_id: third || null, winner_note: note.trim() || null },
              'Awards published on the Smash Off site',
            );
          }}
          className="btn-gradient-green px-6 py-2.5 rounded-xl font-semibold inline-flex items-center gap-2 disabled:opacity-50"
        >
          <Trophy className="w-4 h-4" /> Save &amp; Publish Awards
        </button>
      </div>
    </div>
  );
}
