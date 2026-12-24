'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, ClipboardList, ListOrdered, Radio, RefreshCw, Shield, Trophy, Users } from 'lucide-react';
import { useSmashoff } from '@/components/smashoff/SmashoffData';
import { SMASHOFF_CATEGORY } from '@/lib/smashoff';

const LINKS = [
  { href: '/smashoff', label: 'Matchday', icon: Trophy },
  { href: '/smashoff/players', label: 'Players', icon: Users },
  { href: '/smashoff/schedule', label: 'Fixtures & Results', icon: CalendarDays },
  { href: '/smashoff/standings', label: 'Points Table', icon: ListOrdered },
  { href: '/smashoff/register', label: 'Register', icon: ClipboardList },
  { href: '/smashoff/me', label: 'My Matches', icon: Shield },
];

export default function SmashoffShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { bundle, failed, refresh } = useSmashoff();
  const settings = bundle?.settings;
  const live = !!bundle?.matches.some((m) => m.status === 'live');

  return (
    <div className="smash-site">
      <header className="smash-header">
        <div className="smash-wrap">
          <Link href="/smashoff" className="smash-brand">
            <span className="smash-shuttle" aria-hidden>🏸</span>
            <span>
              <strong>{settings?.tournament_name || "Smash Off '26"}</strong>
              <small>AIChE &amp; IIChE AVVU SC · Badminton · {SMASHOFF_CATEGORY}</small>
            </span>
          </Link>
          <div className="smash-navrow">
            <nav className="smash-nav" aria-label="Smash Off pages">
              {LINKS.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>
                  <Icon aria-hidden /> {label}
                </Link>
              ))}
            </nav>
            <button type="button" onClick={() => void refresh()} className={`smash-sync ${live ? 'is-live' : ''}`} title="Refresh now">
              <Radio aria-hidden /> {live ? 'Live' : 'Sync'} <RefreshCw aria-hidden />
            </button>
          </div>
        </div>
      </header>

      <main className="smash-wrap smash-main">
        {bundle ? (
          children
        ) : failed ? (
          <div className="smash-panel smash-empty">
            <p>Smash Off could not be loaded. Check your internet connection.</p>
            <button type="button" onClick={() => void refresh()} className="smash-btn mt-4">Try again</button>
          </div>
        ) : (
          <p className="smash-empty" role="status">Loading Smash Off…</p>
        )}
      </main>

      <footer className="smash-footer">🏸 AIChE &amp; IIChE AVVU Student Chapter · Live from the Chapter Portal</footer>
    </div>
  );
}
