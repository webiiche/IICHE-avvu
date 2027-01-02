'use client';

import { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { isPortalAdmin } from '@/lib/permissions';

let asked: Promise<boolean> | null = null;

/** Asked once for the whole page. A visitor who is not signed in never causes a request. */
function viewerIsAdmin(): Promise<boolean> {
  if (!/(^|;\s*)sb-[^=]+-auth-token/.test(document.cookie)) return Promise.resolve(false);
  asked ??= (async () => {
    const { createClient } = await import('@/lib/supabase/client');
    const db = createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return false;
    const { data } = await db.from('profiles').select('role, is_admin').eq('id', user.id).maybeSingle();
    return isPortalAdmin(data);
  })().catch(() => {
    asked = null;
    return false;
  });
  return asked;
}

/** On the website's events page, admins get a link to the event's edit form in the portal. */
export default function AdminEditEvent({ id, title }: { id: string; title: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let gone = false;
    void viewerIsAdmin().then((admin) => { if (!gone) setShow(admin); });
    return () => { gone = true; };
  }, []);
  if (!show) return null;
  return (
    <a href={`/dashboard/event-detail/${id}?edit=1`} className="lp-button" aria-label={`Edit ${title}`}>
      <Pencil aria-hidden /> Edit event
    </a>
  );
}
