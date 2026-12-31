'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { QrCode } from 'lucide-react';
import { isPortalAdmin } from '@/lib/permissions';
import { loadPortalShell } from '@/lib/portal-shell';
import { inMediaWing } from '@/lib/quick-search';

/** Only for the people who can make guest links. The page behind it checks again. */
export default function GuestLinksButton() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    void loadPortalShell().then((shell) => setShow(isPortalAdmin(shell?.profile) || inMediaWing(shell?.memberships))).catch(() => {});
  }, []);
  if (!show) return null;
  return (
    <p className="mt-6 text-center">
      <Link href="/dashboard/find-photos/links" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-800 hover:bg-gray-50">
        <QrCode className="h-4 w-4" aria-hidden /> Links for guests
      </Link>
    </p>
  );
}
