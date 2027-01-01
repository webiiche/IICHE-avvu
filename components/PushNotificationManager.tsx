'use client';

import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { isDemoModeClient } from '@/lib/demo';
import { canUseIosWebPush } from '@/lib/pwa';
import { subscribeToPushNotifications } from '@/lib/push/client';

const LATER_KEY = 'iphone-alerts-later';
const LATER_MS = 3 * 24 * 60 * 60 * 1000;

function askedLately(): boolean {
  try {
    return Date.now() - Number(localStorage.getItem(LATER_KEY) || 0) < LATER_MS;
  } catch {
    return false;
  }
}

/**
 * Asks iPhone and iPad members, in the app on their Home Screen, to turn on alerts. Apple shows its own question only
 * after a tap, and only there. How to put the app on the Home Screen is in InstallAppPrompt.
 */
export default function PushNotificationManager() {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setShow(canUseIosWebPush() && Notification.permission === 'default' && !askedLately() && !isDemoModeClient());
  }, []);

  if (!show) return null;

  const later = () => {
    setShow(false);
    try {
      localStorage.setItem(LATER_KEY, String(Date.now()));
    } catch {}
  };

  const turnOn = async () => {
    setBusy(true);
    // Nothing may be waited for before this: iPhone asks only right after the tap.
    const on = await subscribeToPushNotifications().catch(() => false);
    setBusy(false);
    if (on || Notification.permission !== 'default') setShow(false);
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-[70] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none" role="region" aria-label="Turn on notifications">
      <div className="mx-auto max-w-lg pointer-events-auto rounded-2xl border border-indigo-200/80 portal-window shadow-xl p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-gray-900">
          <BellRing className="w-4 h-4 shrink-0" aria-hidden /> Get notifications on your iPhone
        </p>
        <p className="text-xs text-gray-600 mt-1 leading-relaxed">
          Meetings, tasks, approvals and messages, also when the app is closed. Tap Turn on, then <strong>Allow</strong>.
        </p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => void turnOn()} disabled={busy} className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
            {busy ? 'Turning on…' : 'Turn on'}
          </button>
          <button type="button" onClick={later} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-600">Later</button>
        </div>
      </div>
    </div>
  );
}
