'use client';

import { usePathname } from 'next/navigation';
import { CalendarDays, ClipboardList, ListOrdered, Radio, RefreshCw, Shield, Trophy, Users } from 'lucide-react';
import SmashLink, { useSmashoffPath } from '@/components/smashoff/SmashLink';
import { useSmashoff } from '@/components/smashoff/SmashoffData';
import { getKickoffSiteUrl } from '@/lib/kickoff';
import { SMASHOFF_CATEGORY, SMASHOFF_HOSTS } from '@/lib/smashoff';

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
  const toPath = useSmashoffPath();
  const { bundle, failed, refresh } = useSmashoff();
  const settings = bundle?.settings;
  const live = !!bundle?.matches.some((m) => m.status === 'live');

  return (
    <div className="smash-site">
      <header className="smash-header">
        <div className="smash-wrap">
          <SmashLink href="/smashoff" className="smash-brand">
            <span className="smash-shuttle" aria-hidden>🏸</span>
            <span>
              <strong>{settings?.tournament_name || "Smash Off '26"}</strong>
              <small>{SMASHOFF_HOSTS} · Badminton · {SMASHOFF_CATEGORY}</small>
            </span>
          </SmashLink>
          <div className="smash-navrow">
            <nav className="smash-nav" aria-label="Smash Off pages">
              {LINKS.map(({ href, label, icon: Icon }) => (
                <SmashLink key={href} href={href} aria-current={pathname === href || pathname === toPath(href) ? 'page' : undefined}>
                  <Icon aria-hidden /> {label}
                </SmashLink>
              ))}
              <a href={getKickoffSiteUrl()} target="_top"><span aria-hidden>⚽</span> Kick Off</a>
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

      <footer className="smash-footer">🏸 {SMASHOFF_HOSTS} · Live from the Chapter Portal</footer>
    </div>
  );
}
