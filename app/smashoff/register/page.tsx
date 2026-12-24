'use client';

import { useMemo, useState } from 'react';
import { smashoffFormat } from '@/lib/smashoff';
import Link from 'next/link';
import SmashLink from '@/components/smashoff/SmashLink';
import { ArrowRight, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useSmashoff } from '@/components/smashoff/SmashoffData';

export default function SmashoffRegisterPage() {
  const supabase = useMemo(() => createClient(), []);
  const { bundle, refresh } = useSmashoff();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [roll, setRoll] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  if (!bundle) return null;
  const { settings: s, form, players } = bundle;
  const fee = form && form.fee_paise > 0 ? `₹${form.fee_paise / 100}` : null;
  const open = s.registration_open && (!form || form.is_active);

  const register = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: failed } = await supabase.from('smashoff_players').insert({
      name: name.trim(),
      phone: phone.trim() || null,
      roll_number: roll.trim() || null,
      status: 'pending',
    });
    setBusy(false);
    if (failed) {
      setError('Your registration was not saved. Please try again, or ask the organisers.');
      return;
    }
    setDone(true);
    void refresh();
  };

  const steps = fee
    ? [['Fill the form', 'Your name, roll number and contact details.'], [`Pay ${fee} online`, 'Card, UPI or netbanking, handled securely by Razorpay.'], ['You are in', 'Once the payment goes through, your name shows up under Players.']]
    : form
      ? [['Fill the form', 'Your name, roll number and contact details.'], ['You are in', 'Your name shows up under Players right away.'], ['Play', 'Watch Fixtures for your court and match time.']]
      : [['Enter your name', 'Add your phone number so we can reach you.'], ['Wait for approval', 'The organisers check every entry.'], ['Play', 'Watch Fixtures for your court and match time.']];

  return (
    <div className="space-y-6">
      <section className="smash-hero">
        <p className="smash-kicker">Player registration</p>
        <h1 className="mt-1 !text-4xl sm:!text-5xl">Sign up for {s.tournament_name}</h1>
        <p className="smash-lead mt-3">
          For girls only, one against one (singles). Open to students of all departments. {smashoffFormat(s)}.
          {fee ? ` Registration fee: ${fee}.` : ''}
        </p>
        <div className="mt-6">
          {!open ? (
            <p className="smash-chip !text-sm">Registration is closed right now.</p>
          ) : form ? (
            <Link href={`/forms/${form.id}`} target="_top" className="smash-btn">
              {fee ? `Register & pay ${fee}` : 'Register'} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          ) : done ? (
            <p role="status" className="smash-panel max-w-xl">You are registered. The organisers will confirm your entry, and then your name shows up under Players.</p>
          ) : (
            <form onSubmit={register} className="grid max-w-2xl gap-3 sm:grid-cols-3">
              <label><span className="smash-label">Your name</span><input required maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="smash-input" /></label>
              <label><span className="smash-label">Phone</span><input required type="tel" maxLength={20} autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="smash-input" /></label>
              <label><span className="smash-label">Roll number</span><input maxLength={50} value={roll} onChange={(e) => setRoll(e.target.value)} className="smash-input" /></label>
              <div className="sm:col-span-3">
                <button type="submit" disabled={busy || !name.trim()} className="smash-btn">{busy ? 'Saving…' : 'Register'}</button>
                {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-300">{error}</p>}
              </div>
            </form>
          )}
        </div>
        <SmashLink href="/smashoff/players" className="smash-link mt-5 inline-flex items-center gap-1.5">
          <Users className="h-4 w-4" aria-hidden /> See who has registered ({players.length})
        </SmashLink>
      </section>
      <div className="grid gap-4 md:grid-cols-3">
        {steps.map(([title, text], i) => (
          <div key={title} className="smash-panel">
            <span className="smash-step">{i + 1}</span>
            <h3 className="mt-1 uppercase">{title}</h3>
            <p className="mt-1.5 text-sm">{text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
