'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowUp, Eye, EyeOff, Trash2, Upload } from 'lucide-react';
import PortalLoadingScreen from '@/components/PortalLoadingScreen';
import { isPortalAdmin } from '@/lib/permissions';
import { shrinkPhoto } from '@/lib/shrink-photo';
import { createClient } from '@/lib/supabase/client';

type Slide = { id: string; photo_url: string; title: string | null; description: string | null; link_url: string | null; is_active: boolean; display_order: number };

const BUCKET = 'slideshow-photos';
const FIELD = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900';
const ICON = 'grid h-11 w-11 place-items-center rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 disabled:opacity-40';

export default function SlideshowPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [slides, setSlides] = useState<Slide[] | null>(null);
  const [files, setFiles] = useState<{ file: File; preview: string }[]>([]);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState('');
  const picker = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('homepage_slideshow').select('id, photo_url, title, description, link_url, is_active, display_order').order('display_order').order('created_at');
    if (error) toast.error('Could not load the photos');
    setSlides((data as Slide[]) ?? []);
  }, [supabase]);

  useEffect(() => {
    void (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.push('/login');
      const { data: allowed, error } = await supabase.rpc('can_manage_homepage_slides');
      let ok = allowed === true;
      // Before migration 356 the database has no such function; the admins can still work.
      if (error) {
        const { data: profile } = await supabase.from('profiles').select('role, is_admin').eq('id', user.id).maybeSingle();
        ok = isPortalAdmin(profile);
      }
      if (!ok) {
        toast.error('Only the Multimedia wing and admins can change the homepage photos');
        return router.push('/dashboard');
      }
      void load();
    })();
  }, [supabase, router, load]);

  const pick = (list: FileList | null) => {
    const chosen = Array.from(list ?? []).filter((file) => file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name));
    setFiles((now) => [...now, ...chosen.map((file) => ({ file, preview: URL.createObjectURL(file) }))]);
    if (picker.current) picker.current.value = '';
  };
  const drop = (preview: string) => {
    URL.revokeObjectURL(preview);
    setFiles((now) => now.filter((item) => item.preview !== preview));
  };

  const upload = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push('/login');
    // New photos go to the front of the slideshow.
    let order = Math.min(1, ...(slides ?? []).map((slide) => slide.display_order)) - files.length;
    let done = 0;
    for (const { file, preview } of files) {
      setBusy(`Uploading ${done + 1} of ${files.length}…`);
      try {
        const path = `${crypto.randomUUID()}.jpg`;
        const { error: failed } = await supabase.storage.from(BUCKET).upload(path, await shrinkPhoto(file), { contentType: 'image/jpeg' });
        if (failed) throw failed;
        const { error } = await supabase.from('homepage_slideshow').insert({
          photo_url: path, title: title.trim() || null, description: text.trim() || null, link_url: link.trim() || null,
          uploaded_by: user.id, approval_status: 'approved', is_active: true, display_order: order,
        });
        if (error) {
          await supabase.storage.from(BUCKET).remove([path]);
          throw error;
        }
        order += 1;
        done += 1;
        drop(preview);
      } catch (error: any) {
        toast.error(`${file.name}: ${error.message}`);
      }
    }
    setBusy('');
    if (done) {
      toast.success(done === 1 ? 'Photo added' : `${done} photos added`);
      setTitle('');
      setText('');
      setLink('');
    }
    void load();
  };

  const change = async (id: string, values: Partial<Slide>) => {
    const { data, error } = await supabase.from('homepage_slideshow').update(values).eq('id', id).select('id');
    if (error || !data?.length) toast.error('Could not save the change');
    return !error && !!data?.length;
  };

  const move = async (from: number, by: number) => {
    if (!slides) return;
    const next = [...slides];
    const [slide] = next.splice(from, 1);
    next.splice(from + by, 0, slide);
    setBusy('Moving…');
    setSlides(next.map((item, i) => ({ ...item, display_order: i })));
    await Promise.all(next.map((item, i) => (item.display_order === i ? null : change(item.id, { display_order: i }))));
    setBusy('');
    void load();
  };

  const remove = async (slide: Slide) => {
    if (!confirm('Delete this photo from the homepage?')) return;
    const { data, error } = await supabase.from('homepage_slideshow').delete().eq('id', slide.id).select('id');
    if (error || !data?.length) {
      toast.error('Could not delete the photo');
      return;
    }
    // Photos taken from an event page belong to that event, so their file stays.
    if (!slide.photo_url.startsWith('http')) await supabase.storage.from(BUCKET).remove([slide.photo_url]);
    toast.success('Photo deleted');
    void load();
  };

  const address = (path: string) => (path.startsWith('http') ? path : supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);

  if (!slides) return <PortalLoadingScreen message="Loading slideshow…" variant="home" />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Homepage photos</h1>
          <p className="text-gray-600">These photos are shown to everyone on the public website. A change can take five minutes to appear.</p>
        </div>
        <Link href="/#photos" className="font-semibold text-blue-700 underline">See the website</Link>
      </div>

      <section className="mt-6 rounded-xl bg-white p-5 shadow">
        <h2 className="mb-3 text-lg font-bold text-gray-900">Add photos</h2>
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pick(e.dataTransfer.files);
          }}
          className="block cursor-pointer rounded-lg border-2 border-dashed border-gray-300 p-6 text-center text-gray-700 focus-within:border-blue-600"
        >
          <Upload className="mx-auto mb-2 h-7 w-7" aria-hidden />
          Choose photos, or drop them here. Big camera photos are made smaller for you.
          <input ref={picker} type="file" accept="image/*" multiple onChange={(e) => pick(e.target.files)} className="sr-only" />
        </label>
        {files.length > 0 && (
          <>
            <ul className="mt-4 flex flex-wrap gap-3">
              {files.map(({ file, preview }) => (
                <li key={preview} className="text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview} alt={file.name} className="h-24 w-32 rounded-lg bg-gray-100 object-cover" />
                  <button type="button" disabled={!!busy} onClick={() => drop(preview)} className="min-h-[36px] text-sm text-red-700 underline">Remove</button>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <label className="text-sm text-gray-700">Title (optional)<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={90} className={FIELD} /></label>
              <label className="text-sm text-gray-700">Text (optional)<input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} className={FIELD} /></label>
              <label className="text-sm text-gray-700">Link (optional)<input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className={FIELD} /></label>
            </div>
            <button type="button" onClick={() => void upload()} disabled={!!busy} className="mt-4 min-h-[44px] rounded-lg bg-blue-700 px-5 font-semibold text-white disabled:opacity-60">
              {busy || (files.length === 1 ? 'Add 1 photo' : `Add ${files.length} photos`)}
            </button>
          </>
        )}
      </section>

      <h2 className="mb-3 mt-8 text-lg font-bold text-gray-900">On the website ({slides.filter((slide) => slide.is_active).length} shown, {slides.filter((slide) => !slide.is_active).length} hidden)</h2>
      {slides.length === 0 && <p className="text-gray-600">No photos yet. Event posters are shown until you add some.</p>}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {slides.map((slide, i) => (
          <li key={slide.id} className="overflow-hidden rounded-xl bg-white shadow">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={address(slide.photo_url)} alt={slide.title || 'Homepage photo'} loading="lazy" className={`h-48 w-full bg-gray-100 object-cover ${slide.is_active ? '' : 'opacity-40'}`} />
            <div className="p-3">
              <p className="truncate font-semibold text-gray-900">{slide.title || 'No title'}</p>
              <p className="text-sm text-gray-600">{slide.is_active ? 'Shown' : 'Hidden'}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" className={ICON} disabled={!!busy || i === 0} onClick={() => void move(i, -1)} aria-label="Move earlier" title="Move earlier"><ArrowUp className="h-4 w-4" /></button>
                <button type="button" className={ICON} disabled={!!busy || i === slides.length - 1} onClick={() => void move(i, 1)} aria-label="Move later" title="Move later"><ArrowDown className="h-4 w-4" /></button>
                <button type="button" className={ICON} disabled={!!busy} onClick={async () => { if (await change(slide.id, { is_active: !slide.is_active })) void load(); }} aria-label={slide.is_active ? 'Hide' : 'Show'} title={slide.is_active ? 'Hide' : 'Show'}>{slide.is_active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</button>
                <button type="button" className={`${ICON} ml-auto text-red-700`} disabled={!!busy} onClick={() => void remove(slide)} aria-label="Delete" title="Delete"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
