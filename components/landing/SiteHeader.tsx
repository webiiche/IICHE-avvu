'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Menu } from 'lucide-react';

const LINKS = [
  ['/#events', 'Events'],
  ['/#photos', 'Photos'],
  ['/#people', 'People'],
  ['/#games', 'Games'],
  ['/#gate', 'GATE practice'],
  ['/#join', 'Join us'],
];

export default function SiteHeader() {
  const [member, setMember] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);

  // Only for the wording of the button. The dashboard checks the login itself.
  useEffect(() => {
    setMember(/(^|;\s*)sb-.+?-auth-token(\.0)?=./.test(document.cookie));
  }, []);

  const links = LINKS.map(([href, text]) => (
    <Link key={href} href={href} onClick={() => menu.current?.removeAttribute('open')}>{text}</Link>
  ));

  return (
    <header className="lp-header">
      <Link href="/" className="lp-brand">
        <span className="lp-logo"><Image src="/logo.png" alt="" width={48} height={48} priority /></span>
        <span>AIChE and IIChE<br />AVVU SC</span>
      </Link>
      <nav aria-label="Main" className="lp-links">{links}</nav>
      <Link href={member ? '/dashboard' : '/login'} className="lp-button is-light">{member ? 'Open portal' : 'Member login'}</Link>
      <details ref={menu} className="lp-menu">
        <summary aria-label="Menu"><Menu aria-hidden /></summary>
        <nav aria-label="Menu">{links}</nav>
      </details>
    </header>
  );
}
