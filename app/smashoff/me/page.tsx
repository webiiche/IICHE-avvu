'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import SmashLink from '@/components/smashoff/SmashLink';
import { createClient } from '@/lib/supabase/client';
import { useSmashoff } from '@/components/smashoff/SmashoffData';
import SmashoffMatchCard from '@/components/smashoff/SmashoffMatchCard';

type MySmashoff = {
  is_official: boolean;
  registration: { submitted_at: string; player_id: string | null; name: string | null; status: string | null; group_name: string | null } | null;
};

export default function SmashoffMePage() {
  const supabase = useMemo(() => createClient(), []);
  const { bundle } = useSmashoff();
  const [state, setState] = useState<'loading' | 'login' | 'ready' | 'failed'>('loading');
  const [mine, setMine] = useState<MySmashoff | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setState('login');
      return;
    }
    const { data, error: failed } = await supabase.rpc('get_my_smashoff');
    if (failed) {
      setState('failed');
      return;
    }
    setMine(data as MySmashoff);
    setState('ready');
  }, [supabase]);

  useEffect(() => {
    void load();
  }, [load]);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: failed } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (failed) {
      setError(/invalid/i.test(failed.message) ? 'That email or password is not right.' : 'Login did not work. Please try again.');
      return;
    }
    setPassword('');
    await load();
  };

  if (state === 'loading') return <p className="smash-empty" role="status">Loading your matches…</p>;

  if (state === 'failed') {
    return (
      <div className="smash-panel smash-empty">
        <p>Your matches could not be loaded.</p>
        <button type="button" onClick={() => void load()} className="smash-btn mt-4">Try again</button>
      </div>
    );
  }

  if (state === 'login') {
    return (
      <form onSubmit={login} className="smash-panel mx-auto max-w-md space-y-4">
        <div>
          <p className="smash-kicker">Player login</p>
          <h1 className="mt-1 text-2xl">Open your matches</h1>
          <p className="mt-2 text-sm">Use the email and password from your registration form. Portal members can use their portal login.</p>
        </div>
        <label className="block"><span className="smash-label">Email</span><input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="smash-input" /></label>
        <label className="block"><span className="smash-label">Password</span><input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="smash-input" /></label>
        {error && <p role="alert" className="text-sm font-semibold text-red-300">{error}</p>}
        <button type="submit" disabled={busy} className="smash-btn w-full">{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="text-xs">Forgot your password? Ask the organisers to reset it for you.</p>
      </form>
    );
  }

  const reg = mine?.registration;
  const matches = reg?.player_id ? (bundle?.matches || []).filter((m) => m.player1_id === reg.player_id || m.player2_id === reg.player_id) : [];
  return (
    <div className="space-y-5">
      <h1 className="text-3xl">{reg?.name || 'My matches'}</h1>
      {mine?.is_official && (
        <div className="smash-panel">
          <p>You are a Smash Off official.</p>
          <Link href="/dashboard/smashoff" target="_top" className="smash-btn mt-3">Open Smash Off Control</Link>
        </div>
      )}
      {!reg ? (
        <div className="smash-panel smash-empty">
          <p>This login has no Smash Off registration.</p>
          <SmashLink href="/smashoff/register" className="smash-btn mt-4">Register</SmashLink>
        </div>
      ) : (
        <>
          <p className="text-sm">
            {reg.status === 'approved'
              ? `You are in. ${reg.group_name || 'Group A'}.`
              : reg.status === 'rejected'
                ? 'Your entry was not accepted. Please ask the organisers.'
                : 'Your registration was received. The organisers will confirm it.'}
          </p>
          {matches.length === 0
            ? <div className="smash-panel smash-empty">Your matches will show here once they are scheduled.</div>
            : <div className="grid gap-3 md:grid-cols-2">{matches.map((m) => <SmashoffMatchCard key={m.id} match={m} />)}</div>}
        </>
      )}
    </div>
  );
}
