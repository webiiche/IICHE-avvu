'use client';

import { useMemo, useState } from 'react';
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
};

export default function GiftMessagesList({ initial }: { initial: GiftRow[] }) {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState(initial);
  const [search, setSearch] = useState('');

  const remove = async (row: GiftRow) => {
    if (!window.confirm('Delete this message? It also disappears from the gift box of whoever got it.')) return;
    const { data, error } = await supabase.from('christmas_gifts').delete().eq('id', row.id).select('id');
    if (error || !data?.length) {
      toast.error(error?.message || 'The message was not deleted');
      return;
    }
    setRows((list) => list.filter((r) => r.id !== row.id));
    toast.success('Message deleted');
  };

  const word = search.trim().toLowerCase();
  const shown = rows.filter((r) => [r.sender?.name, r.recipient?.name, r.to_everyone ? 'everyone' : '', r.message].join(' ').toLowerCase().includes(word));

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
          </div>
          <button type="button" onClick={() => void remove(r)} aria-label="Delete message" className="p-2 text-red-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button>
        </div>
      ))}
    </div>
  );
}
