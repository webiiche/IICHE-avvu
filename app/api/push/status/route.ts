import { NextResponse } from 'next/server';
import { isValidVapidSubject, resolveVapidSubject, vapidKeysMatch } from '@/lib/push/vapid';

/** Public status check — tells the profile UI whether server-side push is configured. */
export async function GET() {
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY || '';
  const hasPublic = Boolean(vapidPublicKey);
  const hasPrivate = Boolean(vapidPrivateKey);
  const hasWebhook = Boolean(process.env.PUSH_WEBHOOK_SECRET);
  const vapidPairOk = hasPublic && hasPrivate
    ? vapidKeysMatch(vapidPublicKey, vapidPrivateKey)
    : false;
  const vapidSubject = resolveVapidSubject(process.env.VAPID_SUBJECT);
  const vapidSubjectOk = isValidVapidSubject(vapidSubject);
  const configured = hasPublic && hasPrivate && vapidPairOk && vapidSubjectOk;

  return NextResponse.json({
    configured,
    vapidPublic: hasPublic,
    vapidPrivate: hasPrivate,
    vapidPairOk,
    vapidSubjectOk,
    vapidPublicKey: vapidPublicKey || null,
    webhookSecret: hasWebhook,
    /** Full auto-push on every notification insert needs migration 110 + Supabase DB settings. */
    autoDispatchReady: hasPublic && hasPrivate && hasWebhook,
  });
}
