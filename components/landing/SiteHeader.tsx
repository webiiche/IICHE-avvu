'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import FlaskMark from '@/components/landing/FlaskMark';
import { TABS } from '@/lib/landing-tabs';
import { replayPortalDoors } from '@/lib/portal-opening';

export default function SiteHeader() {
  const [member, setMember] = useState(false);
  const [going, setGoing] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const tabs = useRef<HTMLElement>(null);

  // Only for the wording of the button. The dashboard checks the login itself.
  useEffect(() => {
    setMember(/(^|;\s*)sb-.+?-auth-token(\.0)?=./.test(document.cookie));
  }, []);

  // Fetches the other tabs, also those outside the screen of a phone, so that a click opens them at once.
  useEffect(() => {
    const timer = window.setTimeout(() => TABS.forEach(({ href }) => router.prefetch(href)), 1500);
    return () => window.clearTimeout(timer);
  }, [router]);

  useEffect(() => setGoing(null), [pathname]);

  // The tab lights up with the click, also when its page still has to come over a slow connection.
  const go = (event: MouseEvent, href: string) => {
    if (href !== pathname && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) setGoing(href);
  };

  // Whoever goes from here into the portal sees its doors open.
  useEffect(replayPortalDoors, []);

  // On a phone the tabs are wider than the screen, so bring the open one into view.
  useEffect(() => {
    const row = tabs.current;
    const open = row?.querySelector<HTMLElement>('[aria-current]');
    if (row && open) row.scrollLeft = open.offsetLeft - (row.clientWidth - open.offsetWidth) / 2;
  }, [pathname]);

  return (
    <header className="lp-header" data-clear>
      <Link href="/" className="lp-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/aiche-mark.svg" alt="" className="lp-logo is-white" width={62} height={58} />
        <FlaskMark className="lp-logo" />
        <span>AIChE and IIChE<br />AVVU SC</span>
      </Link>
      <nav ref={tabs} aria-label="Main" className="lp-links">
        {TABS.map(({ href, text }) => (
          <Link
            key={href}
            href={href}
            draggable={false}
            onClick={(event) => go(event, href)}
            className={going === href ? 'is-going' : going ? 'is-left' : undefined}
            aria-current={pathname === href ? 'page' : href !== '/' && pathname.startsWith(`${href}/`) ? 'true' : undefined}
          >
            {text}
          </Link>
        ))}
      </nav>
      <Link href={member ? '/dashboard' : '/login'} className="lp-button is-light">{member ? 'Open portal' : 'Member login'}</Link>
    </header>
  );
}
