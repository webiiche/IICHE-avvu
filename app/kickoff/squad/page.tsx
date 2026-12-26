'use client';

import { useCallback, useEffect, useState } from 'react';
import { Lock, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import EmailOtpGate from '@/components/forms/EmailOtpGate';
import { createClient } from '@/lib/supabase/client';
import { sameName } from '@/lib/kickoff-roster';

interface SquadPlayer {
  id: string | null;
  key: string;
  name: string;
  roll_number: string;
  role_type: 'starter' | 'sub';
}

interface EditableSquad {
  id: string;
  name: string;
  captain_name: string | null;
  vice_captain_name: string | null;
  locked: boolean;
  players: { id: string; name: string; roll_number: string | null; role_type: string }[];
}

const MAX_PLAYERS = 10;
const inputClass = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-violet-500';

function SquadEditor({ squad, onSaved }: { squad: EditableSquad; onSaved: () => Promise<void> }) {
  const supabase = createClient();
  const captain = squad.players.find((p) => sameName(p.name, squad.captain_name));
  const [players, setPlayers] = useState<SquadPlayer[]>(() =>
    squad.players
      .filter((p) => p !== captain)
      .map((p) => ({
        id: p.id,
        key: p.id,
        name: p.name,
        roll_number: p.roll_number || '',
        role_type: p.role_type === 'sub' ? 'sub' : 'starter',
      })),
  );
  const [viceKey, setViceKey] = useState(() => players.find((p) => sameName(p.name, squad.vice_captain_name))?.key || '');
  const [saving, setSaving] = useState(false);

  const change = (key: string, values: Partial<SquadPlayer>) =>
    setPlayers((list) => list.map((p) => (p.key === key ? { ...p, ...values } : p)));

  const save = async () => {
    setSaving(true);
    try {
      const { error } = await supabase.rpc('save_my_kickoff_squad', {
        p_team_id: squad.id,
        p_players: players.map(({ key, ...p }) => ({ ...p, vice: key === viceKey })),
      });
      if (error) throw error;
      toast.success('Squad saved');
      await onSaved();
    } catch (err) {
      toast.error((err as { message?: string })?.message || 'Could not save the squad');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="premium-panel space-y-4 rounded-3xl p-5 sm:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div>
        <h2 className="text-xl font-bold text-gray-900">{squad.name}</h2>
        <p className="text-sm text-gray-500">
          {squad.locked
            ? 'Squad changes are closed because your match has begun.'
            : 'Change your players and vice captain, then save. The captain cannot be changed.'}
        </p>
      </div>

      <div className="rounded-2xl bg-gray-100 p-3 text-sm text-gray-700">
        <Lock className="mr-2 inline h-4 w-4" aria-hidden />
        <strong>{squad.captain_name}</strong> · Captain
        {captain?.roll_number ? ` · ${captain.roll_number}` : ''}
      </div>

      <fieldset disabled={squad.locked || saving} className="space-y-3">
        {players.map((p, i) => (
          <div key={p.key} className="space-y-2 rounded-2xl border border-gray-200 bg-white/60 p-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <input required maxLength={80} aria-label={`Player ${i + 2} name`} placeholder="Name" value={p.name} onChange={(e) => change(p.key, { name: e.target.value })} className={inputClass} />
              <input required maxLength={40} aria-label={`Player ${i + 2} roll number`} placeholder="Roll number" value={p.roll_number} onChange={(e) => change(p.key, { roll_number: e.target.value })} className={inputClass} />
            </div>
            <div className="flex items-center justify-between gap-3 text-sm text-gray-700">
              <select aria-label={`Player ${i + 2} role`} value={p.role_type} onChange={(e) => change(p.key, { role_type: e.target.value as 'starter' | 'sub' })} className="rounded-xl border border-gray-200 bg-white px-2 py-1.5">
                <option value="starter">Playing</option>
                <option value="sub">Substitute</option>
              </select>
              <label className="flex items-center gap-2">
                <input type="radio" name={`vice-${squad.id}`} required checked={viceKey === p.key} onChange={() => setViceKey(p.key)} />
                Vice captain
              </label>
              <button
                type="button"
                aria-label={`Remove ${p.name || `player ${i + 2}`}`}
                onClick={() => {
                  setPlayers((list) => list.filter((x) => x.key !== p.key));
                  if (viceKey === p.key) setViceKey('');
                }}
                className="p-1.5 text-red-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        {players.length + 1 < MAX_PLAYERS && (
          <button
            type="button"
            onClick={() => setPlayers((list) => [...list, { id: null, key: `new-${Date.now()}`, name: '', roll_number: '', role_type: 'sub' }])}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-gray-300 py-2.5 text-sm font-semibold text-violet-600"
          >
            <Plus className="h-4 w-4" /> Add player
          </button>
        )}
        {!squad.locked && (
          <button type="submit" className="btn-gradient-purple w-full rounded-2xl px-6 py-3 text-sm font-bold disabled:opacity-60">
            {saving ? 'Saving…' : 'Save squad'}
          </button>
        )}
      </fieldset>
    </form>
  );
}

export default function KickoffSquadPage() {
  const supabase = createClient();
  const [email, setEmail] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [squads, setSquads] = useState<EditableSquad[] | null>(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    const { data, error: err } = await supabase.rpc('get_my_editable_kickoff_squads');
    if (err) {
      setError('Could not load your squad. Please try again.');
      return;
    }
    setSquads((data || []) as EditableSquad[]);
    setVersion((v) => v + 1);
  }, [supabase]);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setEmail(data.session?.user.email ?? null);
      setChecked(true);
      if (data.session) void load();
    });
  }, [supabase, load]);

  const switchEmail = async () => {
    await supabase.auth.signOut({ scope: 'local' });
    setEmail(null);
    setSquads(null);
    setError('');
  };

  return (
    <main className="mx-auto min-h-screen max-w-2xl space-y-5 px-4 py-10">
      <h1 className="text-2xl font-bold text-gray-900">Kick Off squad</h1>
      {!checked ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : !email ? (
        <EmailOtpGate
          title="Sign in to change your squad"
          description="Use the email your team registered with. We send a 6-digit code to it."
          onVerified={async (user) => {
            setEmail(user.email ?? '');
            await load();
          }}
        />
      ) : (
        <>
          <p className="text-sm text-gray-500">
            Signed in as {email}.{' '}
            <button type="button" onClick={() => void switchEmail()} className="font-semibold text-violet-600">
              Use another email
            </button>
          </p>
          {error ? (
            <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-600">
              {error}{' '}
              <button type="button" onClick={() => void load()} className="font-semibold underline">
                Try again
              </button>
            </div>
          ) : !squads ? (
            <p className="text-sm text-gray-500">Loading your squad…</p>
          ) : squads.length === 0 ? (
            <p className="premium-panel rounded-3xl p-6 text-sm text-gray-700">
              Squad changes are not open for a team registered with this email.
            </p>
          ) : (
            squads.map((s) => <SquadEditor key={`${s.id}-${version}`} squad={s} onSaved={load} />)
          )}
        </>
      )}
    </main>
  );
}
