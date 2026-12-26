'use client';

import { useEffect, useRef, useState, type DragEvent } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { createClient } from '@/lib/supabase/client';
import { imageFilesFromDataTransfer } from '@/lib/event-photos';
import { posterPaths, posterUrls, savePosters } from '@/lib/event-posters';

type Item = { key: string; src: string; value: string | File };

let made = 0;
/** iPhone HEIC pictures are left out, because most browsers cannot show them. */
function toItems(files: File[]): Item[] {
  const good = files.filter((file) => file.type.startsWith('image/') && !/hei[cf]$/i.test(file.type));
  if (good.length < files.length) toast.error('Some files were left out. Use PNG, JPG or WebP pictures.');
  return good.map((file) => ({ key: `new-${++made}`, src: URL.createObjectURL(file), value: file }));
}

/** Choose, preview, reorder, replace and remove the posters of one event. Nothing is saved until the button is pressed. */
export default function PosterEditor({ event, onSaved, onCancel }: {
  event: { id: string; title: string; poster_url: string | null };
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [supabase] = useState(createClient);
  const [before] = useState(() => posterPaths(event.poster_url));
  const [items, setItems] = useState<Item[]>(() => {
    const urls = posterUrls(supabase, event.poster_url);
    return before.map((path, i) => ({ key: path, src: urls[i], value: path }));
  });
  const [saving, setSaving] = useState(false);
  const [over, setOver] = useState(false);
  const adder = useRef<HTMLInputElement>(null);
  const replacer = useRef<HTMLInputElement>(null);
  const replacing = useRef<string | null>(null);
  const dragged = useRef<string | null>(null);
  const previews = useRef<string[]>([]);

  useEffect(() => () => previews.current.forEach((src) => URL.revokeObjectURL(src)), []);

  const changed = items.length !== before.length || items.some((item, i) => item.value !== before[i]);

  function fresh(files: File[]) {
    const added = toItems(files);
    previews.current.push(...added.map((item) => item.src));
    return added;
  }
  function add(files: File[]) {
    const added = fresh(files);
    if (added.length) setItems((list) => [...list, ...added]);
  }
  function replace(files: File[]) {
    const [next] = fresh(files.slice(0, 1));
    const key = replacing.current;
    if (next) setItems((list) => list.map((item) => (item.key === key ? next : item)));
  }
  function move(key: string, to: number) {
    setItems((list) => {
      const from = list.findIndex((item) => item.key === key);
      if (from < 0 || to < 0 || to >= list.length || to === from) return list;
      const next = [...list];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  }

  function onDragOver(e: DragEvent) {
    e.preventDefault();
    if (!dragged.current) setOver(true);
  }
  async function onDrop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    if (dragged.current || saving) return;
    const files = await imageFilesFromDataTransfer(e.dataTransfer);
    if (files.length) add(files);
    else toast.error('Only pictures can be added as posters');
  }

  async function save() {
    setSaving(true);
    try {
      const posters = await savePosters(supabase, event, before, items.map((item) => item.value));
      toast.success(posters.length ? `${posters.length > 1 ? 'Posters' : 'Poster'} saved. Sent to the president and vice president.` : 'All posters removed.');
      onSaved();
    } catch (error: any) {
      toast.error(error?.message || 'The posters could not be saved');
    } finally {
      setSaving(false);
    }
  }

  const tool = 'grid h-9 w-9 place-items-center rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 disabled:opacity-30';
  return (
    <div onDragOver={onDragOver} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }} onDrop={(e) => void onDrop(e)}>
      <input ref={adder} type="file" accept="image/*" multiple className="hidden" aria-label="Add posters" onChange={(e) => { add(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
      <input ref={replacer} type="file" accept="image/*" className="hidden" aria-label="Replace poster" onChange={(e) => { replace(Array.from(e.target.files ?? [])); e.target.value = ''; }} />

      {items.length > 0 && (
        <ol className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((item, i) => (
            <li
              key={item.key}
              draggable={!saving}
              onDragStart={(e) => { dragged.current = item.key; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', item.key); }}
              onDragEnter={() => { if (dragged.current) move(dragged.current, i); }}
              onDragEnd={() => { dragged.current = null; }}
              className="premium-card rounded-xl p-2 sm:cursor-grab"
            >
              <div className="relative">
                <img src={item.src} alt={`Poster ${i + 1}`} draggable={false} className="aspect-[4/5] w-full rounded-lg object-contain" />
                <span className="absolute left-2 top-2 rounded-full bg-slate-950/80 px-2 py-0.5 text-xs font-bold text-white">
                  {i + 1}{typeof item.value === 'string' ? '' : ' · New'}
                </span>
              </div>
              <div className="mt-2 flex justify-between gap-1">
                <button type="button" className={tool} disabled={saving || i === 0} onClick={() => move(item.key, i - 1)} aria-label={`Move poster ${i + 1} earlier`} title="Move earlier"><ArrowLeft className="h-4 w-4" /></button>
                <button type="button" className={tool} disabled={saving || i === items.length - 1} onClick={() => move(item.key, i + 1)} aria-label={`Move poster ${i + 1} later`} title="Move later"><ArrowRight className="h-4 w-4" /></button>
                <button type="button" className={tool} disabled={saving} onClick={() => { replacing.current = item.key; replacer.current?.click(); }} aria-label={`Replace poster ${i + 1}`} title="Replace"><RefreshCw className="h-4 w-4" /></button>
                <button type="button" className={`${tool} text-red-600`} disabled={saving} onClick={() => setItems((list) => list.filter((other) => other.key !== item.key))} aria-label={`Remove poster ${i + 1}`} title="Remove"><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <button
        type="button"
        disabled={saving}
        onClick={() => adder.current?.click()}
        className={`flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-6 text-sm text-gray-700 ${over ? 'border-indigo-500 bg-indigo-50' : 'border-gray-300'}`}
      >
        <ImagePlus className="h-7 w-7 text-indigo-600" />
        <span className="font-semibold">{items.length ? 'Add more posters' : 'Choose posters'}</span>
        <span className="hidden text-xs text-gray-500 sm:block">or drop pictures here, as many as you like</span>
      </button>

      <p className="mt-3 text-xs text-gray-600">
        The first poster is the main one. After every change, the president or vice president approves all posters, then faculty.
      </p>
      <div className="mt-4 flex gap-2">
        {onCancel && (
          <button type="button" disabled={saving} onClick={onCancel} className="flex-1 rounded-xl bg-gray-100 py-3 text-sm font-semibold text-gray-700">Cancel</button>
        )}
        <button type="button" disabled={saving || !changed} onClick={() => void save()} className="flex-1 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
          {saving ? 'Saving…' : items.length || !before.length ? 'Save and send for approval' : 'Remove all posters'}
        </button>
      </div>
    </div>
  );
}
