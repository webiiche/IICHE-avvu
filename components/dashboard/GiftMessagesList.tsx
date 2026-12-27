'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Trash2 } from 'lucide-react';
import { formatPortalDateTime } from '@/lib/portal-date';
import { createClient } from '@/lib/supabase/client';

export type GiftRow = {
  id: string;
  message: string;
  to_everyone: boolean;
  created_at: string;
  sender: { name: string } | null;
  recipient: { name: string } | null;
  deleted_at: string | null;
  deleter: { name: string } | null;
};

export default function GiftMessagesList({ initial }: { initial: GiftRow[] }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  useEffect(() => setRows(initial), [initial]);
  const [search, setSearch] = useState('');

  const remove = async (row: GiftRow) => {
    if (!window.confirm('Delete this message? It disappears from the gift box of whoever got it. Admins still see it here, with your name as the one who deleted it.')) return;
    const { data, error } = await (supabase as any).rpc('delete_christmas_gift', { p_id: row.id });
    if (error || !data) {
      toast.error(error?.message || 'The message was not deleted');
      return;
    }
    setRows((list) => list.map((r) => (r.id === row.id ? { ...r, deleted_at: data as string, deleter: null } : r)));
    router.refresh();
    toast.success('Message deleted');
  };

  const word = search.trim().toLowerCase();
  const shown = rows.filter((r) => [r.sender?.name, r.recipient?.name, r.to_everyone ? 'everyone' : '', r.message, r.deleted_at ? 'deleted' : '', r.deleter?.name].join(' ').toLowerCase().includes(word));

  return (
    <div className="space-y-3">
      <input
        type="search"
        aria-label="Search gift messages"
        placeholder="Search a name or message"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full px-4 py-3 border border-gray-300 rounded-xl bg-white text-gray-900"
      />
      {shown.length === 0 && <div className="glass rounded-2xl p-10 text-center text-gray-500">{rows.length === 0 ? 'No gift messages yet.' : 'Nothing found.'}</div>}
      {shown.map((r) => (
        <div key={r.id} className="glass-strong rounded-2xl p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-gray-600">
              <strong className="text-gray-900">{r.sender?.name || 'Removed member'}</strong> to{' '}
              <strong className="text-gray-900">{r.to_everyone ? 'Everyone' : r.recipient?.name || 'Removed member'}</strong> · {formatPortalDateTime(r.created_at)}
            </p>
            <p className="mt-1 text-gray-900 whitespace-pre-wrap break-words">{r.message}</p>
            {r.deleted_at && (
              <p className="mt-2 text-sm font-semibold text-red-600">
                Deleted{r.deleter?.name ? ` by ${r.deleter.name}` : ''} · {formatPortalDateTime(r.deleted_at)} · hidden from the receiver
              </p>
            )}
          </div>
          {!r.deleted_at && <button type="button" onClick={() => void remove(r)} aria-label="Delete message" className="p-2 text-red-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button>}
        </div>
      ))}
    </div>
  );
}
