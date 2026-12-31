'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, Download } from 'lucide-react';
import { formatPortalDate, istDayKey } from '@/lib/portal-date';
import { guestPath, showCode, type GuestFolder } from '@/lib/photo-links';

type PhotoLink = { id: string; code: string; folder: string; ends_on: string; active: boolean };
type Loaded = { open: GuestFolder[]; closed: string[]; problem: string; links: PhotoLink[] };

const FIELD = 'mt-1 h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-900';
const PLAIN = 'inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-60';
const inDays = (days: number) => istDayKey(new Date(Date.now() + days * 86_400_000));

async function ask(method: string, body?: object) {
  const res = await fetch('/api/find-photos/links', { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || 'That did not work. Please try again.');
  return data;
}

export default function GuestLinks() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState('');
  const [folder, setFolder] = useState('');
  const [endsOn, setEndsOn] = useState(() => inDays(14));
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => ask('GET').then(setLoaded).catch((error: Error) => setProblem(error.message)), []);
  useEffect(() => { void load(); }, [load]);

  async function change(work: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await work();
      await load();
      toast.success(done);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'That did not work');
    } finally {
      setBusy(false);
    }
  }

  const address = (link: PhotoLink) => `${window.location.origin}${guestPath(link.code)}`;

  async function saveQr(link: PhotoLink) {
    const QRCode = (await import('qrcode')).default;
    const a = document.createElement('a');
    a.href = await QRCode.toDataURL(address(link), { width: 1000, margin: 2 });
    a.download = `Find my photos ${link.code}.png`;
    a.click();
  }

  if (problem) return <p role="alert" className="premium-panel rounded-2xl p-5 text-sm text-gray-800">{problem}</p>;
  if (!loaded) return <p role="status" className="premium-panel rounded-2xl p-5 text-sm text-gray-800">Loading the folders</p>;
  const today = inDays(0);

  return (
    <div className="space-y-6">
      <form
        className="premium-panel space-y-4 rounded-2xl p-5"
        onSubmit={(e) => {
          e.preventDefault();
          void change(() => ask('POST', { folder, ends_on: endsOn }).then(() => setFolder('')), 'Link made');
        }}
      >
        <h2 className="text-lg font-bold text-gray-900">New link for one event</h2>
        <p className="text-sm text-gray-700">Guests need no login and can only search the folder you choose. Anyone who gets the link can use it, so turn it off when the event is over. Print the code next to the QR code.</p>
        {loaded.problem && <p role="alert" className="text-sm font-medium text-red-700">{loaded.problem}</p>}
        <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
          <label className="text-sm font-semibold text-gray-800">Folder
            <select required value={folder} onChange={(e) => setFolder(e.target.value)} className={FIELD}>
              <option value="">Choose</option>
              {loaded.open.map((item) => <option key={item.folder} value={item.folder}>{item.folder} ({item.photos} photos)</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-gray-800">Last day
            <input type="date" required min={today} max={inDays(90)} value={endsOn} onChange={(e) => setEndsOn(e.target.value)} className={FIELD} />
          </label>
        </div>
        <button type="submit" disabled={busy || !folder} className="min-h-11 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">Make link</button>
        <p className="text-sm text-gray-700">
          Never open to guests: {loaded.closed.length ? loaded.closed.join(', ') : 'folders with K-12, school, children or kids in the name'}. If another folder shows children, add K-12 to its name in Google Drive and run the photo reader again before you make a link.
        </p>
      </form>

      {loaded.links.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-gray-900">Links</h2>
          <ul className="space-y-3">
            {loaded.links.map((link) => {
              const ended = link.ends_on < today;
              const on = link.active && !ended;
              return (
                <li key={link.id} className="premium-panel rounded-2xl p-4">
                  <h3 className="break-words font-bold text-gray-900">{link.folder}</h3>
                  <p className="mt-1 text-sm text-gray-700"><span className="font-mono font-semibold tracking-wider">{showCode(link.code)}</span> · {ended ? `Ended on ${formatPortalDate(link.ends_on)}` : `${on ? 'On' : 'Off'}, last day ${formatPortalDate(link.ends_on)}`}</p>
                  {!ended && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {on && (
                        <>
                          <button type="button" className={PLAIN} onClick={() => navigator.clipboard.writeText(address(link)).then(() => toast.success('Link copied'), () => toast.error('Could not copy'))}><Copy className="h-4 w-4" aria-hidden /> Copy link</button>
                          <button type="button" className={PLAIN} onClick={() => void saveQr(link)}><Download className="h-4 w-4" aria-hidden /> QR code</button>
                        </>
                      )}
                      <button type="button" disabled={busy} className={PLAIN} onClick={() => void change(() => ask('PATCH', { id: link.id, active: !link.active }), link.active ? 'Link is off' : 'Link is on')}>{link.active ? 'Turn off' : 'Turn on'}</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
