'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Download, Loader2, RotateCcw, X } from 'lucide-react';
import { downloadEventPhotos } from '@/lib/event-photo-share';
import type { FoundPhoto as Photo } from '@/lib/photo-results';
import { SelfieError, faceFromPicture, loadFaceModels } from '@/lib/selfie-face';

type Step = 'start' | 'camera' | 'searching' | 'done';

/** Files straight from the camera, which phones cannot open. */
const RAW = /\.(nef|cr2|cr3|arw|dng|raf|orf|rw2)$/i;

const MAIN = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60';
const PLAIN = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-60';

function cameraProblem(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError') return 'The camera is blocked. Allow it for this site in your browser settings, then try again.';
  if (name === 'NotFoundError') return 'This device has no camera. Open this page on your phone.';
  return 'The camera could not be opened. Close other apps that use it, then try again.';
}

function Grid({ photos, onOpen }: { photos: Photo[]; onOpen: (photo: Photo) => void }) {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {photos.map((photo) => (
        <li key={photo.id}>
          <button type="button" onClick={() => onOpen(photo)} className="block aspect-square w-full overflow-hidden rounded-xl bg-gray-200" aria-label={`Open ${photo.name}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.thumb} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-[50%_15%]" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Members search all photos. A guest gives an event code and searches only that event. */
export default function PhotoFinder({ guest }: { guest?: { code: string; event: string } }) {
  const [own, setOwn] = useState(!guest);
  const [step, setStep] = useState<Step>('start');
  const [problem, setProblem] = useState('');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [searched, setSearched] = useState(0);
  const [showMaybe, setShowMaybe] = useState(false);
  const [open, setOpen] = useState<Photo | null>(null);
  const [saving, setSaving] = useState('');
  const [live, setLive] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const gone = useRef(false);

  const stopCamera = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setLive(false);
  }, []);

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (step !== 'camera' || !video.current || !stream.current) return;
    video.current.srcObject = stream.current;
    void video.current.play().catch(() => {});
  }, [step]);

  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  async function startCamera() {
    setProblem('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('No camera');
      const opened = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } } });
      if (gone.current) {
        opened.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = opened;
      setStep('camera');
      void loadFaceModels().catch(() => {});
    } catch (error) {
      setProblem(cameraProblem(error));
    }
  }

  function startCameraAgain() {
    setPhotos([]);
    setStep('start');
    void startCamera();
  }

  async function takeSelfie() {
    const el = video.current;
    if (!el?.videoWidth) return;
    const shot = document.createElement('canvas');
    shot.width = el.videoWidth;
    shot.height = el.videoHeight;
    shot.getContext('2d')?.drawImage(el, 0, 0);
    stopCamera();
    setStep('searching');
    try {
      const face = await faceFromPicture(shot, shot.width, shot.height);
      const res = await fetch(guest ? '/api/find-photos/guest' : '/api/find-photos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(guest ? { face, code: guest.code, own } : { face }) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new SelfieError(data?.error || 'The search did not work. Please try again.');
      setPhotos(data.results);
      setSearched(data.searched);
      setShowMaybe(!data.results.some((photo: Photo) => photo.sure));
      setStep('done');
    } catch (error) {
      if (!(error instanceof SelfieError)) console.error('Photo finder:', error);
      setProblem(error instanceof SelfieError ? error.message : 'The search did not work. Check your connection and try again.');
      setStep('start');
    }
  }

  const sure = photos.filter((photo) => photo.sure);
  const maybe = photos.filter((photo) => !photo.sure);

  async function saveAll() {
    setSaving('Starting');
    try {
      await downloadEventPhotos(
        sure.map((photo) => ({ url: photo.copy, path: `${photo.name.replace(/\.[^.]+$/, '')}.jpg` })),
        (done, total) => setSaving(`Saving ${Math.min(done + 1, total)} of ${total}`),
      );
    } finally {
      setSaving('');
    }
  }

  if (step === 'done') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-auto text-lg font-bold text-gray-900" role="status">
            {searched === 0 ? 'The photos are not ready yet' : sure.length ? `${sure.length} photo${sure.length === 1 ? '' : 's'} of you` : 'No sure match'}
          </h2>
          {sure.length > 0 && (
            <button type="button" className={MAIN} onClick={saveAll} disabled={saving !== ''}>
              <Download className="h-4 w-4" aria-hidden /> {saving || 'Download all'}
            </button>
          )}
          <button type="button" className={PLAIN} onClick={startCameraAgain}>
            <RotateCcw className="h-4 w-4" aria-hidden /> New selfie
          </button>
        </div>
        {searched > 0 && sure.length === 0 && <p className="text-sm text-gray-700">Searched {searched} photos. Try again without glasses or a cap, facing a light.</p>}
        {sure.length > 0 && <Grid photos={sure} onOpen={setOpen} />}
        {maybe.length > 0 && (
          <section className="space-y-3">
            {showMaybe ? (
              <>
                <h3 className="font-bold text-gray-900">Might be you</h3>
                <Grid photos={maybe} onOpen={setOpen} />
              </>
            ) : (
              <button type="button" className={PLAIN} onClick={() => setShowMaybe(true)}>Show {maybe.length} more that might be you</button>
            )}
          </section>
        )}
        {open && (
          <dialog
            ref={dialog}
            onClose={() => setOpen(null)}
            onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
            aria-label={open.name}
            className="m-auto w-[min(96vw,1000px)] max-w-none rounded-2xl bg-[#0b1220] p-3 text-white backdrop:bg-black/80"
          >
            <div className="mb-2 flex items-center gap-2">
              <p className="mr-auto min-w-0 truncate text-sm">{open.folder || open.name}</p>
              <button type="button" onClick={() => dialog.current?.close()} className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-white/10" aria-label="Close">
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={open.view} alt={open.name} className="mx-auto max-h-[70vh] w-auto max-w-full rounded-lg object-contain" />
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={open.copy} download className={MAIN}><Download className="h-4 w-4" aria-hidden /> Download</a>
              <a href={open.original} download className="inline-flex min-h-11 items-center rounded-xl border border-white/40 px-4 text-sm font-semibold hover:bg-white/10">Full-size original{RAW.test(open.name) && ' (camera file, for a computer)'}</a>
            </div>
          </dialog>
        )}
      </div>
    );
  }

  return (
    <section className="premium-panel mx-auto max-w-lg rounded-2xl p-5 text-center">
      {step === 'start' && (
        <>
          <h2 className="text-lg font-bold text-gray-900">{guest ? `Find your photos from ${guest.event}` : 'Find the event photos you are in'}</h2>
          <p className="mt-2 text-sm text-gray-700">Take a selfie. It stays on your device: only numbers that describe your face are sent for the search, and they are not saved.</p>
          {problem && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{problem}</p>}
          {guest && (
            <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-left text-sm font-medium text-gray-900">
              <input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} className="h-5 w-5 shrink-0 accent-indigo-600" />
              I am searching for myself, and I agree that my face is compared with the photos of this event.
            </label>
          )}
          <button type="button" className={`${MAIN} mt-5`} onClick={startCamera} disabled={!own}><Camera className="h-4 w-4" aria-hidden /> {problem ? 'Try again' : 'Open camera'}</button>
        </>
      )}
      {step === 'camera' && (
        <>
          <video ref={video} playsInline muted autoPlay onLoadedData={() => setLive(true)} className="aspect-[4/3] w-full -scale-x-100 rounded-xl bg-black object-cover" aria-label="Camera" />
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" className={MAIN} onClick={takeSelfie} disabled={!live}><Camera className="h-4 w-4" aria-hidden /> Take selfie</button>
            <button type="button" className={PLAIN} onClick={() => { stopCamera(); setStep('start'); }}>Cancel</button>
          </div>
        </>
      )}
      {step === 'searching' && (
        <p role="status" className="flex items-center justify-center gap-2 py-10 text-sm font-semibold text-gray-800">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Looking for you in the photos
        </p>
      )}
    </section>
  );
}
