'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { TABS } from '@/lib/landing-tabs';

export default function SiteHeader() {
  const [member, setMember] = useState(false);
  const pathname = usePathname();
  const tabs = useRef<HTMLElement>(null);

  // Only for the wording of the button. The dashboard checks the login itself.
  useEffect(() => {
    setMember(/(^|;\s*)sb-.+?-auth-token(\.0)?=./.test(document.cookie));
  }, []);

  // On a phone the tabs are wider than the screen, so bring the open one into view.
  useEffect(() => {
    const row = tabs.current;
    const open = row?.querySelector<HTMLElement>('[aria-current]');
    if (row && open) row.scrollLeft = open.offsetLeft - (row.clientWidth - open.offsetWidth) / 2;
  }, [pathname]);

  return (
    <header className="lp-header">
      <Link href="/" className="lp-brand">
        <span className="lp-logo"><Image src="/logo.png" alt="" width={48} height={48} priority /></span>
        <span>AIChE and IIChE<br />AVVU SC</span>
      </Link>
      <nav ref={tabs} aria-label="Main" className="lp-links">
        {TABS.map(({ href, text }) => (
          <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>{text}</Link>
        ))}
      </nav>
      <Link href={member ? '/dashboard' : '/login'} className="lp-button is-light">{member ? 'Open portal' : 'Member login'}</Link>
    </header>
  );
}
