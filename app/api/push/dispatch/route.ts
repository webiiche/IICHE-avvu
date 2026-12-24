import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sendWebPushToUsers } from '@/lib/push/send-web-push';
import { rejectDemoUser } from '@/lib/demo-guard';

type DispatchItem = {
  userId: string;
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // The demo account is public: it must never be able to push arbitrary
  // notifications to members. Normal members use this route (via
  // portal-notifications-client) after inserting portal notifications, so
  // non-demo signed-in users keep working; inputs are validated below.
  const demoDenied = rejectDemoUser(user);
  if (demoDenied) return demoDenied;

  let body: { items?: DispatchItem[]; userIds?: string[]; title?: string; body?: string; url?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const rawItems: DispatchItem[] = [];

  if (body.items?.length) {
    rawItems.push(...body.items);
  } else if (body.userIds?.length && body.title && body.body) {
    for (const userId of body.userIds) {
      rawItems.push({ userId, title: body.title, body: body.body, url: body.url });
    }
  }

  if (!rawItems.length) {
    return NextResponse.json({ error: 'Nothing to dispatch' }, { status: 400 });
  }
  if (rawItems.length > 1000) {
    return NextResponse.json({ error: 'Too many recipients in one dispatch' }, { status: 400 });
  }

  // Validate every item server-side: portal notification links are internal
  // paths, never external URLs (avoids using push as a phishing channel).
  const batches: DispatchItem[] = [];
  for (const item of rawItems) {
    const userId = typeof item?.userId === 'string' ? item.userId.trim() : '';
    const title = typeof item?.title === 'string' ? item.title.trim().slice(0, 150) : '';
    const text = typeof item?.body === 'string' ? item.body.trim().slice(0, 400) : '';
    if (!userId || !title || !text) continue;
    const url =
      typeof item.url === 'string' &&
      item.url.startsWith('/') &&
      !item.url.startsWith('//') &&
      item.url.length <= 500
        ? item.url
        : undefined;
    const tag = typeof item.tag === 'string' ? item.tag.trim().slice(0, 64) || undefined : undefined;
    batches.push({ userId, title, body: text, url, tag });
  }

  if (!batches.length) {
    return NextResponse.json({ error: 'Nothing valid to dispatch' }, { status: 400 });
  }

  let sent = 0;
  let failed = 0;

  const grouped = new Map<string, DispatchItem>();
  for (const item of batches) {
    if (!item.userId || !item.title) continue;
    grouped.set(`${item.userId}:${item.title}:${item.body}`, item);
  }

  const queue = [...grouped.values()];
  for (let i = 0; i < queue.length; i += 10) {
    const results = await Promise.all(
      queue.slice(i, i + 10).map((item) =>
        sendWebPushToUsers([item.userId], { title: item.title, body: item.body, url: item.url, tag: item.tag }),
      ),
    );
    for (const result of results) {
      sent += result.sent;
      failed += result.failed;
    }
  }

  return NextResponse.json({ ok: true, sent, failed });
}
