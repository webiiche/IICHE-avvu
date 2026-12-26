'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { playScanBuzz, playScanOk, unlockScanAudio } from '@/lib/scan-feedback-audio';

export type QrScanResult = {
  ok: boolean;
  message: string;
  /** Set when the person belongs to a different attendance slot. */
  allowParticipantId?: string;
  participantName?: string;
  theirSlot?: string;
  selectedSlot?: string;
};

interface EventQrScannerProps {
  open: boolean;
  onClose: () => void;
  onScanned: (decodedText: string) => void | Promise<QrScanResult | void>;
  /** Mark present after a wrong-slot warning. */
  onAllow?: (participantId: string) => void | Promise<QrScanResult | void>;
  /** Keep camera open after each scan (default: true). */
  continuous?: boolean;
}

/** Same code only — different people can be scanned back-to-back. */
const SAME_CODE_COOLDOWN_MS = 900;
const FLASH_MS = 420;

type Html5QrcodeLike = {
  start: (
    cameraIdOrConfig: string | { facingMode: string },
    config: Record<string, unknown>,
    onSuccess: (decodedText: string) => void,
    onError: () => void,
  ) => Promise<unknown>;
  stop?: () => unknown;
  clear?: () => void;
  scanFile: (file: File, showImage?: boolean) => Promise<string>;
};

async function safelyStopScanner(scanner: { stop?: () => unknown; clear?: () => void } | null) {
  if (!scanner) return;
  try {
    const result = scanner.stop?.();
    if (result != null && typeof (result as Promise<unknown>).then === 'function') {
      await (result as Promise<unknown>).catch(() => {});
    }
  } catch {
    // html5-qrcode throws synchronously if already stopped
  }
  try {
    scanner.clear?.();
  } catch {
    // clear() throws if scanning is still active
  }
}

/** Ask for camera access during the tap so iOS still treats it as a user gesture. */
export async function primeQrCamera(): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
  const attempts: MediaStreamConstraints[] = [
    { audio: false, video: { facingMode: { ideal: 'environment' } } },
    { audio: false, video: true },
  ];
  for (const constraints of attempts) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          /* ignore */
        }
      });
      await new Promise((resolve) => setTimeout(resolve, 120));
      return;
    } catch {
      /* try a simpler constraint set */
    }
  }
}

function pickRearCameraId(cameras: { id: string; label: string }[]): string | null {
  const rear = cameras.find((camera) => /back|rear|environment|world/i.test(camera.label || ''));
  return rear?.id || cameras[0]?.id || null;
}

export default function EventQrScanner({
  open,
  onClose,
  onScanned,
  onAllow,
  continuous = true,
}: EventQrScannerProps) {
  const readerId = useId().replace(/:/g, '');
  const onCloseRef = useRef(onClose);
  const onScannedRef = useRef(onScanned);
  const onAllowRef = useRef(onAllow);
  const lastPayloadRef = useRef('');
  const lastScanAtRef = useRef(0);
  const inflightRef = useRef(new Set<string>());
  const flashTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scannerRef = useRef<Html5QrcodeLike | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const [lastResult, setLastResult] = useState<QrScanResult | null>(null);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  onCloseRef.current = onClose;
  onScannedRef.current = onScanned;
  onAllowRef.current = onAllow;

  function showFlash(kind: 'ok' | 'bad', feedback: QrScanResult) {
    if (kind === 'ok') playScanOk();
    else playScanBuzz();
    setFlash(kind);
    setLastResult(feedback);
    if (kind === 'ok') setScanCount((c) => c + 1);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFlash(null), FLASH_MS);
  }

  async function handleDecoded(decodedText: string) {
    const now = Date.now();
    if (inflightRef.current.has(decodedText)) return;
    if (
      decodedText === lastPayloadRef.current &&
      now - lastScanAtRef.current < SAME_CODE_COOLDOWN_MS
    ) {
      return;
    }

    lastPayloadRef.current = decodedText;
    lastScanAtRef.current = now;
    inflightRef.current.add(decodedText);

    try {
      const result = await onScannedRef.current(decodedText);
      const feedback: QrScanResult = result || {
        ok: true,
        message: 'Scan processed',
      };
      showFlash(feedback.ok ? 'ok' : 'bad', feedback);
    } catch (err) {
      console.error('QR scan callback failed:', err);
      showFlash('bad', { ok: false, message: 'Failed to process QR' });
    } finally {
      inflightRef.current.delete(decodedText);
      if (!continuous) onCloseRef.current();
    }
  }

  useEffect(() => {
    if (!open) {
      setScanCount(0);
      setLastResult(null);
      setFlash(null);
      setCameraError(null);
      lastPayloadRef.current = '';
      lastScanAtRef.current = 0;
      inflightRef.current.clear();
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      return;
    }
    unlockScanAudio();
  }, [open]);

  useEffect(() => {
    if (!open) return;

    let mounted = true;
    let scanner: Html5QrcodeLike | null = null;

    const start = async () => {
      setStarting(true);
      setCameraError(null);
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (!mounted) return;

        const config = {
          fps: 15,
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
            const edge = Math.min(viewfinderWidth, viewfinderHeight);
            const size = Math.max(180, Math.floor(edge * 0.72));
            return { width: size, height: size };
          },
          aspectRatio: 1,
          disableFlip: false,
        };

        const onSuccess = (decodedText: string) => {
          void handleDecoded(decodedText);
        };
        const onError = () => {};

        const tryStart = async (cameraIdOrConfig: string | { facingMode: string }) => {
          await safelyStopScanner(scanner);
          scanner = new Html5Qrcode(readerId) as unknown as Html5QrcodeLike;
          scannerRef.current = scanner;
          await scanner.start(cameraIdOrConfig, config, onSuccess, onError);
        };

        const attempts: Array<string | { facingMode: string }> = [
          { facingMode: 'environment' },
          { facingMode: 'user' },
        ];

        let started = false;
        let lastError: unknown = null;
        for (const attempt of attempts) {
          try {
            await tryStart(attempt);
            started = true;
            break;
          } catch (err) {
            lastError = err;
          }
        }

        if (!started) {
          const cameras = await Html5Qrcode.getCameras().catch(() => []);
          const preferredId = pickRearCameraId(cameras || []);
          const ids = [
            preferredId,
            ...(cameras || []).map((camera) => camera.id),
          ].filter((id, index, all): id is string => Boolean(id) && all.indexOf(id) === index);

          for (const id of ids) {
            try {
              await tryStart(id);
              started = true;
              break;
            } catch (err) {
              lastError = err;
            }
          }
        }

        if (!started) {
          throw lastError || new Error('No camera found');
        }
      } catch (err) {
        console.error('Failed to start QR scanner:', err);
        if (!mounted) return;
        const denied =
          err instanceof DOMException &&
          (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
        setCameraError(
          denied
            ? 'Camera permission is blocked. Allow camera access for this site, then tap Retry.'
            : 'Unable to open the live camera. Retry, or scan a photo of the QR.',
        );
        toast.error('Unable to open camera for QR scanning');
      } finally {
        if (mounted) setStarting(false);
      }
    };

    void start();

    return () => {
      mounted = false;
      scannerRef.current = null;
      void safelyStopScanner(scanner);
    };
    // handleDecoded closes over latest callbacks via refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, readerId, continuous, retryKey]);

  async function scanFromFile(file: File | undefined) {
    if (!file) return;
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      await safelyStopScanner(scannerRef.current);
      const fileScanner = new Html5Qrcode(readerId) as unknown as Html5QrcodeLike;
      scannerRef.current = fileScanner;
      const decoded = await fileScanner.scanFile(file, true);
      await handleDecoded(decoded);
    } catch (err) {
      console.error('QR photo scan failed:', err);
      showFlash('bad', { ok: false, message: 'Could not read a QR from that photo' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (continuous) setRetryKey((key) => key + 1);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl portal-window p-4 pb-6 sm:pb-4 shadow-xl">
        <div className="flex items-center justify-between mb-3 gap-2">
          <div>
            <h4 className="text-sm font-semibold text-gray-900">Scan check-in QR</h4>
            <p className="text-[11px] text-gray-500">Camera stays open — scan, then the next person</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-sm px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold shrink-0"
          >
            Done
          </button>
        </div>

        <div className="relative w-full overflow-hidden rounded-xl border border-gray-200 bg-black min-h-[240px]">
          <div id={readerId} className="w-full min-h-[240px]" />
          {starting && !cameraError && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white text-sm font-semibold">
              Opening camera…
            </div>
          )}
          {flash && (
            <div
              className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 ${
                flash === 'ok' ? 'bg-emerald-500/55 scan-flash-ok' : 'bg-rose-600/60 scan-flash-bad'
              }`}
            >
              {flash === 'ok' ? (
                <CheckCircle2 className="w-16 h-16 text-white drop-shadow-lg" strokeWidth={2.4} />
              ) : (
                <XCircle className="w-16 h-16 text-white drop-shadow-lg" strokeWidth={2.4} />
              )}
              <p className="text-white text-sm font-bold px-4 text-center drop-shadow">
                {lastResult?.message || (flash === 'ok' ? 'Present' : 'Wrong QR')}
              </p>
            </div>
          )}
        </div>

        {cameraError && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
            {cameraError}
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              unlockScanAudio();
              void primeQrCamera().finally(() => setRetryKey((key) => key + 1));
            }}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
          >
            Retry camera
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg bg-gray-100 text-gray-800 text-xs font-semibold hover:bg-gray-200"
          >
            Scan from photo
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => void scanFromFile(e.target.files?.[0])}
          />
        </div>

        <div className="mt-3 space-y-2">
          <p className="text-xs text-gray-600">{scanCount} checked in this session</p>
          {lastResult && !flash && (
            <div
              className={`flex items-start gap-2 rounded-lg px-3 py-2 text-sm ${
                lastResult.ok
                  ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                  : 'bg-rose-50 text-rose-900 border border-rose-200'
              }`}
            >
              {lastResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <span>{lastResult.message}</span>
                {!lastResult.ok && lastResult.allowParticipantId && (
                  <button
                    type="button"
                    onClick={() => {
                      const participantId = lastResult.allowParticipantId;
                      if (!participantId) return;
                      void (async () => {
                        const result = await onAllowRef.current?.(participantId);
                        const feedback: QrScanResult = result || {
                          ok: true,
                          message: 'Present',
                        };
                        showFlash(feedback.ok ? 'ok' : 'bad', feedback);
                      })();
                    }}
                    className="mt-2 block rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    Allow and mark present
                  </button>
                )}
              </div>
            </div>
          )}
          <p className="text-xs text-gray-500">
            Green click = present. Buzz = wrong QR. Point at the next code as soon as you hear it.
          </p>
        </div>
      </div>
    </div>
  );
}
