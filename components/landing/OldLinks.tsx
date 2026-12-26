'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { tabForOldLink } from '@/lib/landing-tabs';

/** Sends old links to a part of the home page, such as those saved in calendars, to the right tab. */
export default function OldLinks() {
  const router = useRouter();
  useEffect(() => {
    const open = () => {
      const tab = tabForOldLink(window.location.hash);
      if (tab) router.replace(tab);
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, [router]);
  return null;
}
