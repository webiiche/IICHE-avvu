import Link from 'next/link';
import { redirect } from 'next/navigation';
import GiftMessagesList, { type GiftRow } from '@/components/dashboard/GiftMessagesList';
import { isPortalAdmin } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Admins only: who sent which Christmas gift message to whom. The database refuses everyone else too (349). */
export default async function GiftMessagesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile } = await supabase.from('profiles').select('is_admin, role').eq('id', user.id).maybeSingle();
  if (!isPortalAdmin(profile as any)) redirect('/dashboard');

  const { data, error } = await (supabase as any)
    .from('christmas_gifts')
    .select('id, message, to_everyone, created_at, deleted_at, deleter:profiles!christmas_gifts_deleted_by_fkey(name), sender:profiles!christmas_gifts_sender_id_fkey(name), recipient:profiles!christmas_gifts_recipient_id_fkey(name)')
    .order('created_at', { ascending: false })
    .limit(1000);

  return (
    <div className="min-h-screen bg-mesh overflow-x-clip">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-gradient">Gift messages</h1>
          <Link href="/dashboard/admin" className="text-sm text-gray-600 hover:text-indigo-600">← Admin Panel</Link>
        </div>
        {error ? (
          <div className="glass rounded-2xl p-8 text-center text-gray-700">The messages could not be loaded. Refresh the page to try again.</div>
        ) : (
          <GiftMessagesList initial={(data || []) as GiftRow[]} />
        )}
      </div>
    </div>
  );
}
