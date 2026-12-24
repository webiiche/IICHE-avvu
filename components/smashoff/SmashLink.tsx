'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { smashoffPath } from '@/lib/smashoff';

const never = () => () => {};

/** Smash Off pages open at /smashoff/... on the portal and at /... on smashoff.iicheavvu.in (see next.config.js). */
export function useSmashoffPath(): (path: string) => string {
  const ownSite = useSyncExternalStore(never, () => window.location.hostname.startsWith('smashoff.'), () => false);
  return (path) => smashoffPath(path, ownSite);
}

export default function SmashLink({ href, ...rest }: Omit<React.ComponentProps<typeof Link>, 'href'> & { href: string }) {
  const toPath = useSmashoffPath();
  return <Link href={toPath(href)} {...rest} />;
}
